// Drives the real app inside the stage on a fixed timeline. All timing uses timers and
// Web Animations, so Chrome's virtual time renders it frame-exact (see render.mjs).
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'
const $ = (id) => document.getElementById(id)
const app = $('app')
const doc = () => app.contentDocument
const q = (sel, n = 0) => doc().querySelectorAll(sel)[n] ?? fail(`missing ${sel} [${n}]`)
const fail = (why) => { throw new Error(why) }
const mark = (name) => window.__mark?.(name)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const byText = (sel, text) => [...doc().querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(text)) ?? fail(`missing ${sel} "${text}"`)

// ---- camera: where the app sits on the stage ----
let cam = { x: 160, y: 150, s: 1 }
const camCss = (c) => `translate(${c.x}px, ${c.y}px) scale(${c.s})`
function move(to, ms, easing = IN_OUT) {
  mark('move')
  app.animate([{ transform: camCss(cam) }, { transform: camCss(to) }], { duration: ms, easing, fill: 'both' })
  cam = to
}
/** put app point (cx, cy) at stage point (sx, sy) at scale s */
const at = (cx, cy, s, sx = 960, sy = 540) => ({ x: sx - cx * s, y: sy - cy * s, s })
const WINDOW = { x: 160, y: 150, s: 1 }
const centre = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }

// ---- words ----
const line = $('line')
function say(text) {
  mark('say')
  line.textContent = text
  line.animate([{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 260, easing: OUT, fill: 'both' })
}
const hush = () => line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: OUT, fill: 'both' })

// ---- pointer ----
const cursor = $('cursor')
let cur = [1500, 900]
function point(el, ms = 420) {
  const [x, y] = centre(el)
  const to = [cam.x + x * cam.s, cam.y + y * cam.s]
  cursor.animate([{ opacity: 1, transform: `translate(${cur[0]}px, ${cur[1]}px)` }, { opacity: 1, transform: `translate(${to[0]}px, ${to[1]}px)` }], { duration: ms, easing: IN_OUT, fill: 'both' })
  cur = to
  return wait(ms)
}
const hidePointer = () => cursor.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards', composite: 'add' }) && (cursor.style.display = 'none')
async function tap(el, ms) {
  await point(el, ms)
  cursor.animate([{ scale: 1 }, { scale: 0.8 }, { scale: 1 }], { duration: 180, easing: OUT })
  mark('tap')
  el.click()
}
async function type(input, text, cps = 30) {
  const set = Object.getOwnPropertyDescriptor(app.contentWindow.HTMLInputElement.prototype, 'value').set
  input.focus()
  for (let i = 1; i <= text.length; i++) {
    set.call(input, text.slice(0, i))
    input.dispatchEvent(new app.contentWindow.Event('input', { bubbles: true }))
    mark('key')
    await wait(1000 / cps)
  }
}
const go = (label) => { mark('go'); byText('.navbar a, .navbar button', label).click() }

// ---- end card: one orb cropped out of the gallery ----
function cropOrb() {
  const d = $('orb').contentDocument
  const big = [...d.querySelectorAll('.orb')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && r.top > 0 && r.bottom < 900).sort((a, b) => b[1].width - a[1].width)[0]
  const r = big[1], pad = r.width * 0.3
  // only the glass: hide the gallery's labels and neighbours
  d.head.append(Object.assign(d.createElement('style'), { textContent: 'body * { visibility: hidden !important } [data-mark], [data-mark] * { visibility: visible !important }' }))
  big[0].setAttribute('data-mark', '')
  Object.assign($('mark').style, { width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` })
  Object.assign($('orb').style, { left: `${-(r.x - pad)}px`, top: `${-(r.y - pad)}px` })
}

// ---- warm-up in real time: visit each screen once so every orb image is cached ----
async function warm() {
  await document.fonts.ready
  for (const route of ['pessoas/p-thiago', 'pessoas', 'linha-do-tempo', 'perguntar', 'inicio']) {
    app.contentWindow.location.hash = `#/${route}`
    await wait(1800)
  }
  cropOrb()
  const [cx, cy] = centre(q('.cluster__box'))
  cam = at(cx, cy, 2.05)
  app.style.transform = camCss(cam)
  window.__ready = true
}

// ---- the film ----
const QUESTION = 'Quando é o Natal na casa da minha mãe?'
export const SECONDS = 25
async function film() {
  // 1. open inside the glass, already moving
  move(WINDOW, 1700)
  await wait(120)
  mark('tap')
  q('.cluster__orb', 3).click()
  await wait(1180)
  say('Suas conversas viram memória')
  await wait(1500)
  await tap(q('.cluster__orb', 5))
  await wait(1250)

  // 2. ask
  hush()
  await wait(140)
  go('Perguntar')
  await wait(300)
  say('Pergunte qualquer coisa')
  await tap(q('.askfield input'), 380)
  await type(q('.askfield input'), QUESTION, 34)
  await tap(q('.askfield__go'), 260)
  await wait(300)
  move(at(1010, 380, 1.22, 960, 600), 900)
  await wait(2600)
  say('A resposta mostra de onde veio')
  await wait(700)
  await tap(q('.cite', 0), 360)
  await wait(1500)

  // 3. people
  hush()
  move(WINDOW, 600)
  await wait(150)
  go('Pessoas')
  await wait(350)
  say('As pessoas, pelo que elas disseram')
  await wait(650)
  await tap(q('[data-node="p-thiago"]'), 420)
  await wait(900)
  move(at(1180, 400, 1.2, 960, 610), 800)
  await tap(q('.evidence__toggle'), 380)
  await wait(1700)

  // 4. time
  hush()
  move(WINDOW, 600)
  doc().dispatchEvent(new app.contentWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await wait(420)
  go('Linha do tempo')
  await wait(300)
  say('E quando tudo aconteceu')
  await wait(500)
  await tap(byText('.tlhead__years button, .tlhead__years a', '2025'), 380)
  await wait(1000)
  await tap(byText('.tlhead__years button, .tlhead__years a', '2024'), 220)
  await wait(1100)

  // 5. the window becomes the mark
  hush()
  cursor.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' })
  move(at(800, 450, 0.16, 960, 400), 620)
  await wait(330)
  mark('end')
  $('end').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: OUT, fill: 'both' })
  $('mark').animate([{ opacity: 0, transform: 'scale(0.86)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: OUT, fill: 'both', delay: 120 })
  $('name').animate([{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 420, easing: OUT, fill: 'both', delay: 300 })
  $('soon').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: OUT, fill: 'both', delay: 760 })
}

const marks = []
window.__start = () => { const t0 = performance.now(); window.__mark = (name) => marks.push([name, Math.round(performance.now() - t0)]); film().then(() => (window.__done = true), (e) => (window.__error = String(e?.stack ?? e))) }
window.__marks = () => marks
app.addEventListener('load', () => $('orb').contentDocument?.readyState === 'complete' ? warm() : $('orb').addEventListener('load', warm), { once: true })
