import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { openDb } from '../core/db/open.ts'
import { recover, unblock } from '../core/jobs/queue.ts'
import { JobRunner } from '../core/jobs/runner.ts'
import { handlers, syncJobs } from '../core/indexing/handlers.ts'
import { createService } from './service.ts'
import { createEngineHolder } from './engineKey.ts'
import { runSmoke } from './smoke.ts'
import type { PushEvents } from '../shared/api.ts'

// an isolated data folder for smoke runs and experiments
if (process.env.RECALL_USER_DATA) app.setPath('userData', process.env.RECALL_USER_DATA)

let win: BrowserWindow | null = null
const send = <E extends keyof PushEvents>(event: E, payload: PushEvents[E]) => win?.webContents.send(event, payload)

app.whenReady().then(async () => {
  const db = openDb(join(app.getPath('userData'), 'recall.db'))
  recover(db)
  syncJobs(db)
  const engine = createEngineHolder(db)

  // coalesce bursts of progress updates into one repaint signal
  let pending: NodeJS.Timeout | null = null
  const jobsChanged = () => (pending ??= setTimeout(() => ((pending = null), send('jobs:changed', null)), 150))
  const runner = new JobRunner(db, handlers, () => engine.get(), () => {
    jobsChanged()
  })

  const service = createService({
    db,
    engine: () => engine.get(),
    engineStatus: () => engine.status(),
    changed: (what) => (what === 'jobs' ? jobsChanged() : send('data:changed', null)),
    kickJobs: () => runner.kick(),
    emitAsk: (askId, event) => send('ask:event', { askId, event }),
  })

  const all = {
    ...service,
    async 'import:pick'() {
      const r = await dialog.showOpenDialog(win!, {
        title: 'Escolha o export do WhatsApp',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Export do WhatsApp', extensions: ['txt', 'zip'] }],
      })
      return r.canceled ? [] : r.filePaths
    },
    'engine:setKey'(key: string) {
      engine.save(key)
      unblock(db)
      runner.kick()
      jobsChanged()
      return engine.status()
    },
    'engine:clearKey'() {
      engine.clear()
      return engine.status()
    },
    'window:act'(action: 'minimize' | 'maximize' | 'close') {
      if (action === 'minimize') win?.minimize()
      else if (action === 'close') win?.close()
      else if (win?.isMaximized()) win.unmaximize()
      else win?.maximize()
    },
    async 'engine:test'() {
      const e = engine.get()
      if (!e) return { ok: false, message: 'Nenhuma chave configurada.' }
      try {
        await e.embed(['teste de conexão'], 'query', 'teste')
        return { ok: true, message: `Conectado. Modelos: ${e.models.answer} e ${e.models.embed}.` }
      } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : String(err) }
      }
    },
  }
  for (const [channel, fn] of Object.entries(all)) {
    ipcMain.handle(channel, (_e, ...args: unknown[]) => (fn as (...a: unknown[]) => unknown)(...args))
  }

  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#F5F5F3',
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
  // links in messages open in the browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.ELECTRON_RENDERER_URL) await win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else await win.loadFile(join(import.meta.dirname, '../renderer/index.html'))

  runner.start()
  app.on('before-quit', () => void runner.stop())

  if (process.env.RECALL_SMOKE_DIR) {
    const code = await runSmoke(win, process.env.RECALL_SMOKE_DIR)
    app.exit(code)
  }
})

app.on('window-all-closed', () => app.quit())
