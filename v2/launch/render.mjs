// Renders the film: serves v2/ over http, advances the page clock (clock.js) one frame
// at a time and pipes PNG frames to ffmpeg. Usage: node render.mjs [out.mp4] [seconds] [startSecond]
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { launch, sleep } from './cdp.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const [out = 'work/picture.mp4', seconds = '25', from = '0'] = process.argv.slice(2)
const FPS = 60
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const body = await readFile(join(ROOT, path))
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(4391)

process.on('uncaughtException', (e) => { console.error(e.message); process.exit(1) })
process.on('unhandledRejection', (e) => { console.error(e?.message ?? e); process.exit(1) })
// software raster: with the GPU on, each screenshot waits about 1.5 s for a frame; off, about 0.25 s, same picture
const c = await launch({ args: ['--disable-gpu'] })
const die = (why) => { console.error(why); c.close(); process.exit(1) }
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(import.meta.dirname, 'clock.js'), 'utf8') })
await c.send('Page.navigate', { url: 'http://localhost:4391/launch/film.html' })
// tick, let React commit, then freeze whatever that started so the picture shows its first frame
const tick = (settle = 0) => c.js(`(async () => { __tick(1000 / ${FPS}); await __settle(${settle}); __hold() })()`)
// warm-up runs on the same clock: tick without recording until the stage says it is ready
await sleep(1500)
for (let i = 0; i < 3000 && !(await c.js('window.__ready === true')); i++) await tick(2)
console.log('ready after', Math.round(performance.now()), 'ms')
if (!(await c.js('window.__ready === true'))) throw new Error('stage never became ready')

const enc = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] })

await c.js('window.__start()')
let last = null, tTick = 0, tShot = 0
const missed = []
const total = Math.round(Number(seconds) * FPS), skip = Math.round(Number(from) * FPS)
for (let f = 0; f < total; f++) {
  let t0 = performance.now(); await tick(); tTick += performance.now() - t0; t0 = performance.now()
  if (f % 30 === 0 && (await c.js('window.__error'))) die(await c.js('window.__error'))
  if (f < skip) continue
  let shot = await c.send('Page.captureScreenshot', { format: 'png' })
  for (let tries = 0; !shot.data && tries < 60; tries++) { await sleep(50); shot = await c.send('Page.captureScreenshot', { format: 'png' }) }
  if (!shot.data) { missed.push(f); if (!last) throw new Error(`no picture for frame ${f}`) }
  tShot += performance.now() - t0
  const png = shot.data ? Buffer.from(shot.data, 'base64') : last
  last = png
  if (!enc.stdin.write(png)) await new Promise((r) => enc.stdin.once('drain', r))
  if (f % 60 === 0) { console.log('frame', f, '/', total, 'tick ms', Math.round(tTick / 60), 'shot ms', Math.round(tShot / 60)); tTick = tShot = 0 }
}
enc.stdin.end()
await new Promise((r) => enc.on('close', r))
console.log('frames repeated because Chrome gave no picture:', missed.length, missed.slice(0, 20).join(','))
writeFileSync(out.replace(/\.mp4$/, '.marks.json'), JSON.stringify(await c.js('window.__marks()')))
const done = await c.js('window.__done === true')
console.log('done', out, 'film finished:', done)
c.close()
server.close()
process.exit(done && !missed.length ? 0 : 1)
