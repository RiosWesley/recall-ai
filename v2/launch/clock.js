// Frame-exact clock, injected into every frame before the app's own scripts.
// Replaces timers, requestAnimationFrame and the animation clock with one counter
// that render.mjs advances one frame at a time, so the film renders the same every run.
// (Chrome's own virtual time stalls whenever a page changes its URL, which this app does.)
(() => {
  let now = 0
  let ids = 0
  const epoch = Date.now()
  const timers = new Map()
  let frames = new Map()
  const real = window.setTimeout.bind(window)
  const guard = (fn) => { try { fn() } catch (e) { console.error(e) } }

  performance.now = () => now
  Date.now = () => epoch + now
  window.setTimeout = (fn, ms = 0, ...args) => (timers.set(++ids, { at: now + Math.max(0, ms), fn, args }), ids)
  window.setInterval = (fn, ms = 0, ...args) => (timers.set(++ids, { at: now + ms, fn, args, every: Math.max(1, ms) }), ids)
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id)
  window.requestAnimationFrame = (fn) => (frames.set(++ids, fn), ids)
  window.cancelAnimationFrame = (id) => void frames.delete(id)
  window.requestIdleCallback = (fn) => window.setTimeout(() => fn({ didTimeout: false, timeRemaining: () => 8 }), 1)
  window.cancelIdleCallback = window.clearTimeout

  /** take over anything that started since the last look: freeze it at its first frame */
  function hold() {
    const fresh = new Set()
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running') continue
      // new, or restarted by the app (reverse)
      if (!a.__held) a.currentTime = a.playbackRate < 0 ? a.effect.getComputedTiming().endTime : 0
      a.pause()
      a.__held = true
      fresh.add(a)
    }
    return fresh
  }
  window.__hold = () => {
    hold()
    for (const f of document.querySelectorAll('iframe')) guard(() => f.contentWindow.__hold?.())
  }

  function stepAnimations(dt) {
    const fresh = hold()
    for (const a of document.getAnimations()) {
      if (fresh.has(a) || !a.__held || a.playState !== 'paused') continue
      const end = a.effect.getComputedTiming().endTime
      const t = Number(a.currentTime ?? 0) + dt * a.playbackRate
      if ((a.playbackRate > 0 && t >= end) || (a.playbackRate < 0 && t <= 0)) guard(() => a.finish())
      else a.currentTime = t
    }
  }

  function runTimers(until) {
    for (;;) {
      let due = null, dueId = 0
      for (const [id, t] of timers) if (t.at <= until && (!due || t.at < due.at)) { due = t; dueId = id }
      if (!due) return
      now = Math.max(now, due.at)
      if (due.every) due.at += due.every
      else timers.delete(dueId)
      guard(() => due.fn(...due.args))
    }
  }

  /** advance this document by dt ms, then every same-origin frame inside it */
  window.__tick = (dt) => {
    stepAnimations(dt)
    // runTimers moves `now` to each timer it fires, so the frame's end is fixed first
    const end = Math.round((now + dt) * 1000) / 1000
    runTimers(end)
    now = end
    const due = frames
    frames = new Map()
    for (const fn of due.values()) guard(() => fn(now))
    for (const f of document.querySelectorAll('iframe')) guard(() => f.contentWindow.__tick?.(dt))
    hold()
  }
  /** let real work (React commits, image decodes) settle before the picture is taken */
  window.__settle = (ms = 0) => new Promise((r) => real(() => real(r, ms), 0))
})()
