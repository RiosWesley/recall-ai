// Opens the built app on a data folder and saves a picture of each route, to look at real screens.
//   npm run build && node eval/shots.mjs --data <dir> --out <dir> [--size 1440x900] route [route ...]
// A route is a hash path ("pessoas/p1"); "route@selector" clicks that selector before the picture,
// and "route@@js" runs that expression instead. Uses a copy-safe debug port; closes only its own window.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(`--${name}`) ? args.splice(args.indexOf(`--${name}`), 2)[1] : fallback)
const data = flag('data')
const out = flag('out')
const [width, height] = flag('size', '1440x900').split('x').map(Number)
const wait = Number(flag('wait', '1600'))
if (!data || !out || !args.length) {
  console.error('use: node eval/shots.mjs --data <dir> --out <dir> route [route ...]')
  process.exit(1)
}
mkdirSync(out, { recursive: true })

const PORT = 9555
const electron = createRequire(import.meta.url)('electron')
const proc = spawn(electron, ['.', `--remote-debugging-port=${PORT}`], { env: { ...process.env, RECALL_USER_DATA: resolve(data) }, stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function page() {
  for (let i = 0; i < 40; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
      const t = targets.find((x) => x.type === 'page')
      if (t) return t.webSocketDebuggerUrl
    } catch {
      // not listening yet
    }
    await sleep(250)
  }
  throw new Error('the app did not open')
}

try {
  const ws = new WebSocket(await page())
  await new Promise((r) => (ws.onopen = r))
  let seq = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id) waiting.get(d.id)?.(d.result ?? d.error)
    // console errors, blocked loads (Content-Security-Policy) and uncaught exceptions
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text.slice(0, 300))
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 300) ?? d.params.exceptionDetails.text)
  }
  const send = (method, params = {}) =>
    new Promise((r) => {
      const id = ++seq
      waiting.set(id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const js = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }))?.result?.value
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await send('Log.enable')
  await send('Runtime.enable')
  // load again with the listeners on, so problems while the page starts are seen too
  await send('Page.reload')
  await sleep(2500)
  for (const [i, spec] of args.entries()) {
    const [route, ...action] = spec.split('@')
    await js(`location.hash = ${JSON.stringify(`#/${route}`)}`)
    await sleep(wait)
    if (action.length > 1) await js(action.slice(1).join('@'))
    else if (action[0]) await js(`document.querySelector(${JSON.stringify(action[0])})?.click()`)
    if (action.length) await sleep(900)
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    const name = `${String(i + 1).padStart(2, '0')}-${route.replace(/[^\w-]+/g, '_').slice(0, 40)}.png`
    writeFileSync(join(out, name), Buffer.from(shot.data, 'base64'))
    const text = await js(`(document.querySelector('main') || document.body).innerText.replace(/\\s+/g, ' ').slice(0, 220)`)
    console.log(`${name}: ${text}`)
  }
  if (errors.length) console.log('errors:', errors)
  ws.close()
} finally {
  proc.kill()
}
