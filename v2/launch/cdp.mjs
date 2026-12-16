// Minimal CDP client for headless Chrome: used by the film capture.
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function launch({ port = 9371, width = 1920, height = 1080, args = [] } = {}) {
  const proc = spawn(CHROME, ['--headless=new', ...args, `--remote-debugging-port=${port}`, '--hide-scrollbars', '--force-color-profile=srgb', `--window-size=${width},${height}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'recall-film-'))}`, 'about:blank'])
  process.on('exit', () => proc.kill())
  await sleep(2000)
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let seq = 0
  const waiting = new Map()
  const listeners = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id) return waiting.get(d.id)?.(d.result ?? d.error)
    listeners.get(d.method)?.(d.params)
  }
  const send = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const once = (method) => new Promise((r) => listeners.set(method, (p) => { listeners.delete(method); r(p) }))
  const js = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  return { send, once, js, close: () => { ws.close(); proc.kill() } }
}
