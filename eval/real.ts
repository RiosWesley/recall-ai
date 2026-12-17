// Search accuracy on the user's real chats, against the right answers they marked in the app
// (Buscar and Perguntar: "É a resposta certa"). Safe for agents to run and read:
//   - prints only numbers, case ids and ranks: never message text, names or questions;
//   - opens recall.db read-only; the only writes are the question-vector cache (a separate file
//     next to it) and one engine_usage row per embedding call, kind 'avaliacao';
//   - makes zero generation calls (the engine refuses them); the only API use is embedding the
//     questions, cached by text hash, so a repeat run costs nothing. --no-engine is free.
//
//   npm run eval:real -- [--data <pasta>] [--no-engine] [--json] [--save <arquivo>] [--compare <arquivo>]
//   pasta: --data, or RECALL_USER_DATA; key: GEMINI_API_KEY (the key saved in the app is not readable here)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import Database from 'better-sqlite3'
import { migrations } from '../src/core/db/migrations.ts'
import { createGemini } from '../src/core/ai/gemini.ts'
import { costUsd } from '../src/core/ai/prices.ts'
import { usageRecorder, type Recorder } from '../src/core/ai/usage.ts'
import { EngineError } from '../src/core/ai/engine.ts'
import { rank, type Ranked } from '../src/core/search/search.ts'
import { hasVectors } from '../src/core/search/vector.ts'
import { listCases, resolveTargets } from '../src/core/eval/cases.ts'
import { compareRanks, firstRank, metrics, type Metrics, type Rank } from '../src/core/eval/metrics.ts'
import { evalEngine } from '../src/core/eval/evalEngine.ts'

const MODES = ['palavras', 'embeddings', 'fusao'] as const
type Mode = (typeof MODES)[number]

interface Report {
  version: 1
  cases: number
  /** case ids whose marked messages are no longer in the database: left out of every number */
  unresolved: number[]
  /** case ids that failed, with a code only */
  errors: { id: number; code: string }[]
  embedModel: string | null
  /** null when the mode did not run (no key, --no-engine, or no embedding index) */
  modes: Record<Mode, Metrics | null>
  /** case id -> 1-based rank of the first chunk holding a right message; null = not in the list */
  ranks: Record<Mode, Record<string, Rank>>
  cost: { embedCalls: number; embeddedTexts: number; cachedTexts: number; inputTokens: number; usd: number; unpricedCalls: number }
}

const fail = (msg: string): never => {
  console.error(msg)
  process.exit(1)
}

const { values: opt } = parseArgs({
  options: {
    data: { type: 'string' },
    'no-engine': { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    save: { type: 'string' },
    compare: { type: 'string' },
  },
})

const folder = opt.data ?? process.env.RECALL_USER_DATA ?? fail('Diga onde estão os dados: --data <pasta> ou RECALL_USER_DATA.')
const dbPath = join(folder, 'recall.db')
if (!existsSync(dbPath)) fail('recall.db não encontrado nessa pasta.')

function openReadonly(): Database.Database {
  try {
    return new Database(dbPath, { readonly: true, fileMustExist: true })
  } catch (err) {
    return fail(`Não abriu o banco só para leitura (${(err as { code?: string }).code ?? 'erro'}). Abra e feche o app uma vez e tente de novo.`)
  }
}
const db = openReadonly()
if ((db.pragma('user_version', { simple: true }) as number) < migrations.length) fail('O banco é de uma versão anterior. Abra o app uma vez para atualizá-lo.')

// spend goes to engine_usage like every other call, through a second connection opened only if a call happens
const cost = { inputTokens: 0, usd: 0, unpricedCalls: 0 }
let writer: Database.Database | null = null
let recordUsage: Recorder | null = null
const record: Recorder = (entry) => {
  const at = new Date().toISOString()
  const usd = costUsd(entry.model, at, entry.tokens?.input ?? null, entry.tokens?.output ?? null)
  cost.inputTokens += entry.tokens?.input ?? 0
  if (usd === null) cost.unpricedCalls++
  else cost.usd += usd
  if (!recordUsage) {
    writer = new Database(dbPath, { fileMustExist: true })
    writer.pragma('busy_timeout = 5000')
    recordUsage = usageRecorder(writer)
  }
  recordUsage(entry)
}

const key = process.env.GEMINI_API_KEY
const inner = key && !opt['no-engine'] ? createGemini(key, record) : null
const cached = inner && hasVectors(db, inner) ? evalEngine(inner, join(folder, 'recall-eval-cache.db')) : null
let engine = cached?.engine ?? null

const cases = listCases(db)
const report: Report = {
  version: 1,
  cases: cases.length,
  unresolved: [],
  errors: [],
  embedModel: engine?.models.embed ?? null,
  modes: { palavras: null, embeddings: null, fusao: null },
  ranks: { palavras: {}, embeddings: {}, fusao: {} },
  cost: { embedCalls: 0, embeddedTexts: 0, cachedTexts: 0, inputTokens: 0, usd: 0, unpricedCalls: 0 },
}
const code = (err: unknown) => (err instanceof EngineError ? err.code : ((err as { code?: string }).code ?? 'erro'))

if (engine) {
  // every question in as few calls as possible; rank() then reads them from the cache
  try {
    await engine.embed(cases.map((c) => c.question), 'query', 'avaliacao')
  } catch (err) {
    // one failure is enough: words still run, the other modes report "não rodou"
    report.errors.push({ id: 0, code: `embed:${code(err)}` })
    engine = null
  }
}

for (const c of cases) {
  const want = new Set(resolveTargets(db, c.targets))
  if (!want.size) {
    report.unresolved.push(c.id)
    continue
  }
  const at = (r: Ranked, list: number[]) => firstRank(list, (chunk) => (r.chunks.get(chunk) ?? []).some((m) => want.has(m)))
  try {
    // dates in the question ("ano passado") are read from the day it was marked; no filters chosen
    const words = await rank(db, null, c.question, {}, c.createdOn)
    report.ranks.palavras[c.id] = at(words, words.fused)
    if (engine) {
      const r = await rank(db, engine, c.question, {}, c.createdOn)
      if (r.semantic !== 'ok') report.errors.push({ id: c.id, code: r.semantic })
      else {
        report.ranks.embeddings[c.id] = at(r, r.vectorChunks)
        report.ranks.fusao[c.id] = at(r, r.fused)
      }
    }
  } catch (err) {
    report.errors.push({ id: c.id, code: code(err) })
  }
}

for (const m of MODES) {
  const ranks = Object.values(report.ranks[m])
  report.modes[m] = ranks.length ? metrics(ranks) : null
}
const distinct = new Set(cases.map((c) => c.question)).size
report.cost = { embedCalls: cached?.stats.calls ?? 0, embeddedTexts: cached?.stats.texts ?? 0, cachedTexts: engine ? distinct - (cached?.stats.texts ?? 0) : 0, ...cost }
cached?.close()
db.close()
;(writer as Database.Database | null)?.close()

if (opt.save) {
  mkdirSync(dirname(opt.save), { recursive: true })
  writeFileSync(opt.save, JSON.stringify(report, null, 2))
}
const base = opt.compare ? (JSON.parse(readFileSync(opt.compare, 'utf8')) as Report) : null
const diff = base
  ? Object.fromEntries(MODES.filter((m) => report.modes[m] && base.modes[m]).map((m) => [m, compareRanks(base.ranks[m], report.ranks[m])]))
  : null

if (opt.json) {
  console.log(JSON.stringify(diff ? { ...report, compare: diff } : report, null, 2))
} else {
  const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(6)
  const delta = (a: number, b: number, f: (x: number) => string) => (a === b ? ' =' : ` ${a > b ? '+' : ''}${f(a - b).trim()}`)
  console.log(`casos: ${report.cases} · medidos: ${report.cases - report.unresolved.length}${report.unresolved.length ? ` · sem a mensagem no banco: ${report.unresolved.join(', ')}` : ''}`)
  console.log(`embeddings: ${report.embedModel ?? (opt['no-engine'] ? 'desligados (--no-engine)' : !key ? 'desligados (sem GEMINI_API_KEY)' : 'sem índice de embeddings')}`)
  console.log('\nmodo           n   R@1   R@5  R@10    MRR')
  for (const m of MODES) {
    const x = report.modes[m]
    const b = base?.modes[m]
    if (!x) console.log(`${m.padEnd(11)}  não rodou`)
    else
      console.log(
        `${m.padEnd(11)}${String(x.n).padStart(4)}${pct(x.r1)}${pct(x.r5)}${pct(x.r10)}${x.mrr.toFixed(3).padStart(7)}` +
          (b ? `   vs base: ${x.r5 === b.r5 && x.mrr === b.mrr ? 'igual' : `R@5${delta(x.r5, b.r5, pct)} MRR${delta(x.mrr, b.mrr, (v) => v.toFixed(3))}`}` : ''),
      )
  }
  console.log('\nposição por caso (— = fora da lista)')
  const ids = [...new Set(MODES.flatMap((m) => Object.keys(report.ranks[m])))].sort((a, b) => +a - +b)
  for (const id of ids) console.log(`  caso ${id.padStart(3)}  ` + MODES.filter((m) => report.modes[m]).map((m) => `${m} ${report.ranks[m][id] ?? '—'}`).join('  '))
  if (report.errors.length) console.log(`\nfalhas: ${report.errors.map((e) => `caso ${e.id} ${e.code}`).join(', ')}`)
  if (diff)
    for (const [m, d] of Object.entries(diff)) {
      const fmt = (l: { id: number; from: Rank; to: Rank }[]) => l.map((c) => `#${c.id} (${c.from ?? '—'}→${c.to ?? '—'})`).join(', ') || 'nenhum'
      console.log(`\n${m}: melhoraram ${fmt(d.better)} · pioraram ${fmt(d.worse)}`)
      if (d.added.length || d.removed.length) console.log(`  casos novos: ${d.added.join(', ') || 'nenhum'} · fora desta rodada: ${d.removed.join(', ') || 'nenhum'}`)
    }
  const c = report.cost
  console.log(
    `\nchamadas de geração: 0 · chamadas de embedding: ${c.embedCalls} (${c.embeddedTexts} perguntas novas, ${c.cachedTexts} do cache, ${c.inputTokens} tokens, ` +
      `${c.unpricedCalls ? '≥ ' : ''}US$ ${c.usd.toFixed(6).replace(".", ",")})`,
  )
}
