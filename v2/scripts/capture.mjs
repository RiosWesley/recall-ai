// Interactive screenshots + graph pan/zoom frame rate, via headless Chrome over CDP.
// Run after `npm run build`: node scripts/capture.mjs   (Node >= 22 for global WebSocket)
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const page = `file:///${join(root, 'dist/index.html').replace(/\\/g, '/')}`
const out = join(root, 'screenshots')
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=9334', '--hide-scrollbars', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'recall-'))}`, 'about:blank'])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await sleep(2000)
const targets = await (await fetch('http://127.0.0.1:9334/json')).json()
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let seq = 0
const waiting = new Map()
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  waiting.get(d.id)?.(d.result)
}
const send = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const js = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value
const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
const go = async (hash) => { await send('Page.navigate', { url: `${page}#/${hash}` }); await sleep(900) }
const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64')); console.log('saved', name) }
const key = async (k, code, modifiers = 0, vk) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, modifiers, windowsVirtualKeyCode: vk })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, modifiers, windowsVirtualKeyCode: vk })
}
const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`)
const center = (sel) => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
await send('Page.enable')
await size(1440, 900)

// 1. Ctrl+K palette, empty then with a query
await go('pessoas')
await key('k', 'KeyK', 2, 75)
await sleep(400)
await shot('palette-open')
await send('Input.insertText', { text: 'camarão' })
await sleep(300)
await shot('palette-query')
await key('Escape', 'Escape', 0, 27)
await sleep(300)
console.log('palette closed:', await js(`!document.querySelector('.palette')`), 'focus back on:', await js('document.activeElement?.getAttribute("aria-label")'))

// 2. Filters: last 90 days, then one chat
await click('.gfilters fieldset:nth-of-type(2) .chip:nth-child(3)')
await sleep(500)
await shot('filter-90-dias')
await js(`(() => { const s = document.querySelector('.gfilters select'); s.value = 'c-corrida'; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
await click('.gfilters fieldset:nth-of-type(2) .chip:nth-child(1)')
await sleep(500)
await shot('filter-corrida')

// 3. Person morph mid-flight, then evidence expanded
await go('pessoas')
await send('Page.reload') // hash-only navigation keeps React filter state; reload resets it
await sleep(900)
const [tx, ty] = await center('[data-node="p-thiago"]')
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: tx, y: ty, button: 'left', clickCount: 1 })
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tx, y: ty, button: 'left', clickCount: 1 })
await sleep(60)
console.log('flight clone in body:', await js(`(() => { const c = document.querySelector('body > .shero__orb'); return c ? c.getBoundingClientRect().x.toFixed(0) : null })()`))
await shot('morph-mid-flight')
await sleep(600)
console.log('focus after open:', await js('document.activeElement?.textContent'))
await click('.evidence__toggle')
await sleep(450)
await shot('evidence-expanded')

// 4. Merge flow
await go('pessoas/p-felipe')
await click('.merge .btn--primary')
await sleep(200)
await shot('merge-coalescing')
await sleep(900)
await shot('merge-accepted')
await js(`location.hash = '#/pessoas/p-fe'`)
await sleep(700)
await shot('merge-alias-route')

// 5. Placeholder route and tall gallery
await go('inicio')
await shot('placeholder-inicio')
await size(1440, 2200)
await go('galeria')
await shot('galeria-full')
await size(1440, 900)

// 6. Frame rate while dragging and wheel-zooming the graph (real pointer events)
await go('pessoas')
await js(`window.__fps = new Promise(res => { const t0 = performance.now(); let n = 0, worst = 0, last = t0;
  const f = t => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(f); else res({ fps: +(n / ((t - t0) / 1000)).toFixed(1), worstMs: +worst.toFixed(1) }) }; requestAnimationFrame(f) }); 1`)
const sx = 700, sy = 760
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', clickCount: 1 })
for (let i = 0; i < 90; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx + Math.sin(i / 8) * 200, y: sy - i, button: 'left', buttons: 1 })
  await sleep(16)
}
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sx, y: sy - 90, button: 'left', clickCount: 1 })
for (let i = 0; i < 30; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 900, y: 450, deltaX: 0, deltaY: i < 15 ? -60 : 60 })
  await sleep(16)
}
console.log('graph pan+zoom:', JSON.stringify(await js('window.__fps')))

ws.close()
proc.kill()
