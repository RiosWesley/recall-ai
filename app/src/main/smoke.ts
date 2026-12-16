// RECALL_SMOKE_DIR=<folder with exports> npm run dev
// Drives import and search from inside the renderer, through the real preload bridge,
// prints what happened and exits. Use with RECALL_USER_DATA pointing at a scratch folder.
import type { BrowserWindow } from 'electron'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export async function runSmoke(win: BrowserWindow, dir: string): Promise<number> {
  const exports = (d: string) => (existsSync(d) ? readdirSync(d).filter((f) => /\.(txt|zip)$/i.test(f)).map((f) => join(d, f)) : [])
  // an older export in <dir>/older goes first, so the newer one has to merge into it
  const files = [...exports(join(dir, 'older')), ...exports(dir)]
  const script = `(async () => {
    const r = window.recall
    const log = []
    for (const f of ${JSON.stringify(files)}) {
      const p = await r.invoke('import:preview', f)
      const self = p.participants.find((x) => x.name === 'Marina Duarte') ? 'Marina Duarte' : null
      const rep = await r.invoke('import:commit', f, { chatId: p.matches.find((m) => m.share >= 0.5 || m.sameName)?.chatId, selfName: self })
      log.push(rep.chatName + ': +' + rep.added + ' (' + rep.alreadyPresent + ' já existiam)')
    }
    for (let i = 0; i < 100; i++) {
      const jobs = await r.invoke('jobs:list')
      if (jobs.filter((j) => j.kind === 'index').every((j) => j.status === 'done')) break
      await new Promise((ok) => setTimeout(ok, 200))
    }
    const s = await r.invoke('search', { query: 'receita do pão de queijo', filters: {}, order: 'relevancia' })
    const top = s.passages[0] && s.messages.find((m) => m.id === s.passages[0].hits[0].id)
    const jobs = await r.invoke('jobs:list')
    // walk the real screens and read what they render
    const errors = []
    window.addEventListener('error', (e) => errors.push(String(e.message)))
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
    const screen = async (hash, ms = 800) => {
      location.hash = hash
      await wait(ms)
      return (document.querySelector('main') || document.body).innerText.replace(/\\s+/g, ' ').slice(0, 160)
    }
    const chats = await r.invoke('chats:list')
    const fam = chats.find((c) => /fam/i.test(c.name)) || chats[0]
    const msgs = await r.invoke('chats:messages', fam.id)
    const ui = {
      conversas: await screen('#/conversas'),
      leitor: await screen('#/conversas/' + fam.id + '?m=' + msgs[Math.floor(msgs.length / 2)].id),
      buscar: await screen('#/buscar?q=' + encodeURIComponent('pão de queijo'), 1500),
      perguntar: await screen('#/perguntar?p=' + encodeURIComponent('qual a receita do pão de queijo?'), 2500),
      contagem: await screen('#/perguntar?p=' + encodeURIComponent('quantas vezes falamos de pão de queijo?'), 2500),
      processamento: await screen('#/processamento'),
      errors,
    }
    // what the screens actually rendered, by selector
    const count = async (hash, sel, ms = 1200) => ((location.hash = hash), await wait(ms), document.querySelectorAll(sel).length)
    const derived = await r.invoke('chats:derived', fam.id)
    ui.checks = {
      listRows: await count('#/conversas', '.crow'),
      readerMessages: await count('#/conversas/' + fam.id + '?m=' + msgs[Math.floor(msgs.length / 2)].id, '.msg'),
      readerSelected: document.querySelectorAll('.msg.is-selected').length,
      searchCards: await count('#/buscar?q=' + encodeURIComponent('receita pão de queijo'), '[id^="res-"]', 1500),
      searchBar: document.querySelector('.rbar__summary')?.textContent,
      askSources: await count('#/perguntar?p=' + encodeURIComponent('onde é a festa do casamento?'), '.scard', 2500),
      askRail: document.querySelectorAll('.arail__item').length,
      derived: [derived.summaries.length, derived.facts.length, derived.events.length],
    }
    return { log, ui, chats: chats.map((c) => c.name + ' ' + c.messageCount), hits: s.hitCount, semantic: s.semantic, top: top && top.text.slice(0, 80),
      jobs: jobs.map((j) => j.kind + ':' + j.status).reduce((a, k) => ((a[k] = (a[k] || 0) + 1), a), {}) }
  })()`
  try {
    const result = await win.webContents.executeJavaScript(script)
    console.log('[smoke] ' + JSON.stringify(result, null, 1))
    return result.hits > 0 ? 0 : 1
  } catch (err) {
    console.error('[smoke] failed', err)
    return 1
  }
}
