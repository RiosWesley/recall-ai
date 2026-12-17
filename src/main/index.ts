import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { openDb } from '../core/db/open.ts'
import { recover, unblock } from '../core/jobs/queue.ts'
import { LocalHost } from '../core/ai/local/host.ts'
import { JobRunner } from '../core/jobs/runner.ts'
import { ensureEmbeddings, handlers, syncJobs } from '../core/indexing/handlers.ts'
import { createService } from './service.ts'
import { keyStores } from './engineKey.ts'
import { createEngineHolder } from './engineHolder.ts'
import { createLocalService, installedPieces } from './engineLocal.ts'
import { engineHandlers } from './engineIpc.ts'
import { runSmoke } from './smoke.ts'
import type { PushEvents } from '../shared/api.ts'
import { createSyncController } from '../core/sync/controller.ts'
import { ensureSyncSchema } from '../core/sync/schema.ts'
import { createSyncHandlers, type SyncHandlers } from './sync/syncService.ts'
import { previewSync } from './sync/preview.ts'
import { registerPhotoScheme, servePhotos } from './sync/photoScheme.ts'
import { seedPreviewPhotos } from './sync/previewPhotos.ts'
import { serveMedia } from './media/mediaScheme.ts'
import { createAppearance } from './appearance.ts'
import { setMediaRoot } from '../core/media/store.ts'
import { windowState } from './windowState.ts'
import { completeWipe } from '../core/wipe/wipe.ts'
import { removeLocalEngine } from '../core/wipe/localEngine.ts'
import { createDataHandlers } from './dataService.ts'
import { createOnboardingHandlers } from './onboardingService.ts'

// The data folder is %APPDATA%\recall in development and installed alike (docs/instalador.md): pinned
// here so a product name in the installer can never move it. RECALL_USER_DATA picks an isolated
// folder for smoke runs and experiments.
app.setPath('userData', process.env.RECALL_USER_DATA || join(app.getPath('appData'), 'recall'))
// the same id as the installer's shortcuts (electron-builder.yml), so the taskbar groups them
if (app.isPackaged) app.setAppUserModelId('app.recall.desktop')
// one Recall per data folder: a second launch brings the open window forward instead
// after "apagar tudo" the app starts itself again while the old process is still letting go of the lock
const RESTARTED = '--recall-reiniciado'
let primary = app.requestSingleInstanceLock()
if (!primary && !process.argv.includes(RESTARTED)) app.quit()
registerPhotoScheme()

let win: BrowserWindow | null = null
app.on('second-instance', () => {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
})
const send = <E extends keyof PushEvents>(event: E, payload: PushEvents[E]) => win?.webContents.send(event, payload)

app.whenReady().then(async () => {
  for (let i = 0; !primary && process.argv.includes(RESTARTED) && i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250))
    primary = app.requestSingleInstanceLock()
  }
  if (!primary) return app.quit()
  // a wipe asked for before the restart (Ajustes > Dados) is finished before anything opens a file
  try {
    completeWipe(app.getPath('userData'), { removeModels: removeLocalEngine })
  } catch (err) {
    dialog.showErrorBox('Recall', `Não foi possível terminar de apagar os dados: ${err instanceof Error ? err.message : String(err)}\n\nFeche programas que possam estar usando a pasta de dados e abra o Recall de novo; ele continua de onde parou.`)
    return app.exit(1)
  }
  const db = openDb(join(app.getPath('userData'), 'recall.db'))
  // audio, photos and videos of the chats, stored once by content (docs/midia.md)
  setMediaRoot(join(app.getPath('userData'), 'midia'))
  recover(db)
  syncJobs(db)
  // coalesce bursts of progress updates into one repaint signal
  let pending: NodeJS.Timeout | null = null
  const jobsChanged = () => (pending ??= setTimeout(() => ((pending = null), send('jobs:changed', null)), 150))

  // the engine follows the saved mode (Ajustes > Motor de IA); one LocalHost for the whole app
  const keys = keyStores(db)
  const engine = createEngineHolder({
    db,
    keys,
    installed: installedPieces,
    makeHost: () => new LocalHost(),
    onChange: () => engineChanged(),
  })
  const runner = new JobRunner(
    db,
    handlers,
    () => engine.get(),
    () => jobsChanged(),
    () => engine.waiting(),
  )
  /** Mode, key or local pieces changed: waiting work tries again, and vectors of the new embedding model are queued. */
  function engineChanged() {
    unblock(db)
    const e = engine.get()
    if (e) ensureEmbeddings(db, e)
    runner.kick()
    jobsChanged()
    send('engine:changed', null)
  }
  const local = createLocalService({ holder: engine, progress: (t) => send('local:progress', t), changed: () => send('engine:changed', null) })

  const service = createService({
    db,
    engine: () => engine.get(),
    engineStatus: () => engine.status(),
    changed: (what) => (what === 'jobs' ? jobsChanged() : send('data:changed', null)),
    kickJobs: () => runner.kick(),
    emitAsk: (askId, event) => send('ask:event', { askId, event }),
  })

  // the WhatsApp connection; RECALL_SYNC_PREVIEW swaps in a fake one for screenshots (preview.ts), never when installed
  let syncChanged: NodeJS.Timeout | null = null
  const sendSyncChanged = () => (syncChanged ??= setTimeout(() => ((syncChanged = null), send('sync:changed', null)), 200))
  let sync: ReturnType<typeof createSyncController> | null = null
  let syncHandlers: SyncHandlers
  if (process.env.RECALL_SYNC_PREVIEW && !app.isPackaged) {
    ensureSyncSchema(db)
    syncHandlers = previewSync(db, process.env.RECALL_SYNC_PREVIEW, sendSyncChanged)
  } else {
    sync = createSyncController({
      db,
      userData: app.getPath('userData'),
      onStored: () => {
        runner.kick()
        jobsChanged()
        send('data:changed', null)
      },
      onChange: sendSyncChanged,
      log: (msg) => console.error(msg),
    })
    syncHandlers = createSyncHandlers(sync)
  }
  // development only: drawn profile pictures for a synthetic data folder (previewPhotos.ts)
  if (process.env.RECALL_PREVIEW_PHOTOS && !app.isPackaged) seedPreviewPhotos(db, join(app.getPath('userData'), 'whatsapp', 'fotos'))
  servePhotos(join(app.getPath('userData'), 'whatsapp', 'fotos'))
  serveMedia()

  // theme, movement and photos (Ajustes > Aparência); the theme applies before the window opens
  const appearance = createAppearance(db, () => win)
  const all = {
    ...service,
    ...syncHandlers,
    async 'import:pick'() {
      const r = await dialog.showOpenDialog(win!, {
        title: 'Escolha o export do WhatsApp',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Export do WhatsApp', extensions: ['txt', 'zip'] }],
      })
      return r.canceled ? [] : r.filePaths
    },
    ...engineHandlers({ db, holder: engine, keys, local }),
    ...appearance.handlers,
    ...createOnboardingHandlers({ db, engineConfigured: () => engine.status().configured }),
    ...createDataHandlers({
      db,
      userData: app.getPath('userData'),
      stopJobs: () => runner.stop(),
      startJobs: () => runner.start(),
      async stopAll() {
        local.cancel()
        await runner.stop()
        // logs this computer out of WhatsApp when connected; a dead network must not hold the wipe
        await Promise.race([sync?.disconnect().catch(() => {}), new Promise((r) => setTimeout(r, 10_000))])
        await sync?.stop()
        await engine.stop()
      },
      restart() {
        db.close()
        app.relaunch({ args: [...process.argv.slice(1).filter((a) => a !== RESTARTED), RESTARTED] })
        app.exit(0)
      },
      openFolder: (path) => void shell.openPath(path),
      changed: () => (jobsChanged(), send('data:changed', null)),
    }),
    'window:act'(action: 'minimize' | 'maximize' | 'close') {
      if (action === 'minimize') win?.minimize()
      else if (action === 'close') win?.close()
      else if (win?.isMaximized()) win.unmaximize()
      else win?.maximize()
    },
  }
  for (const [channel, fn] of Object.entries(all)) {
    ipcMain.handle(channel, (_e, ...args: unknown[]) => (fn as (...a: unknown[]) => unknown)(...args))
  }

  // the same minimum as the screens' CSS (.app in App.css), so the window never cuts them
  const minimum = { width: 1100, height: 700 }
  const place = windowState(join(app.getPath('userData'), 'janela.json'), minimum)
  win = new BrowserWindow({
    ...place.bounds,
    minWidth: minimum.width,
    minHeight: minimum.height,
    backgroundColor: appearance.background(),
    title: 'Recall',
    // the title bar is drawn by the app (drag region and window controls)
    frame: false,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  if (place.maximized) win.maximize()
  place.track(win)
  // links in messages open in the browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // nor does a link the window follows: the window only ever shows the app's own page
  win.webContents.on('will-navigate', (e, url) => {
    const current = win!.webContents.getURL()
    const here = URL.canParse(current) ? new URL(current) : null
    const there = URL.canParse(url) ? new URL(url) : null
    if (here && there && there.protocol === here.protocol && there.host === here.host && there.pathname === here.pathname) return
    e.preventDefault()
    if (/^https?:/.test(url)) void shell.openExternal(url)
  })
  if (process.env.ELECTRON_RENDERER_URL) await win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else await win.loadFile(join(import.meta.dirname, '../renderer/index.html'))

  // vectors missing for the current embedding model (a mode changed while the app was closed)
  const ready = engine.get()
  if (ready) {
    // work that waited for a key in the last session runs now if the key came another way (an environment variable)
    unblock(db)
    ensureEmbeddings(db, ready)
  }
  runner.start()
  sync?.start()
  app.on('before-quit', () => {
    local.cancel()
    void runner.stop()
    void sync?.stop()
    // the llama-server processes; they also die with this process (server.ts)
    void engine.stop()
  })

  if (process.env.RECALL_SMOKE_DIR) {
    const code = await runSmoke(win, process.env.RECALL_SMOKE_DIR)
    app.exit(code)
  }
})

app.on('window-all-closed', () => app.quit())
