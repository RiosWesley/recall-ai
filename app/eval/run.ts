// Evaluation: imports the synthetic exports through the real importer, builds the
// indexes through the real job queue, and prints recall@k for each retriever.
//   npm run eval            (fake embeddings unless GEMINI_API_KEY is set)
import { readFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDb } from '../src/core/db/open.ts'
import { commitImport, loadExport } from '../src/core/import/importer.ts'
import { enqueue } from '../src/core/jobs/queue.ts'
import { JobRunner } from '../src/core/jobs/runner.ts'
import { handlers } from '../src/core/indexing/handlers.ts'
import { INDEX_VERSION } from '../src/core/indexing/versions.ts'
import { rank } from '../src/core/search/search.ts'
import { ftsSearch } from '../src/core/search/fts.ts'
import { parseQuery } from '../src/core/search/query.ts'
import { createGemini } from '../src/core/ai/gemini.ts'
import { createFakeEngine } from './fakeEngine.ts'
import { questions, TODAY } from './questions.ts'

const here = dirname(fileURLToPath(import.meta.url))
const dataDir = join(here, 'data')
const key = process.env.GEMINI_API_KEY
const engine = key ? createGemini(key) : createFakeEngine()
const engineLabel = key ? `Gemini (${engine.models.embed}, ${engine.models.embedDims}d)` : 'FAKE engine (hashed word features, not semantic)'

// one database per engine, reused while the data is unchanged, so real embeddings are paid once
const cacheDir = join(here, '.data')
mkdirSync(cacheDir, { recursive: true })
const dbPath = join(cacheDir, `eval-${engine.models.embed}.db`)
const manifest = JSON.parse(readFileSync(join(dataDir, 'manifest.json'), 'utf8')) as { file: string; chat: string; keys: Record<string, number> }[]
const stamp = readFileSync(join(dataDir, 'manifest.json'), 'utf8') + ':' + JSON.stringify(INDEX_VERSION)
if (existsSync(dbPath)) {
  const old = openDb(dbPath)
  const same = old.prepare("SELECT value FROM settings WHERE key = 'eval.stamp'").pluck().get() === stamp
  old.close()
  if (!same) for (const ext of ['', '-wal', '-shm']) rmSync(dbPath + ext, { force: true })
}
const db = openDb(dbPath)
const fresh = !db.prepare("SELECT value FROM settings WHERE key = 'eval.stamp'").get()

if (fresh) {
  // the older family export first, so the newer one exercises the incremental merge
  const files = ['older/Conversa do WhatsApp com Família Duarte.txt', ...readdirSync(dataDir).filter((f) => /\.(txt|zip)$/.test(f))]
  for (const f of files) {
    const ex = loadExport(join(dataDir, f))
    const existing = db.prepare('SELECT id FROM chats WHERE name = ?').pluck().get(ex.source.chatName) as number | undefined
    const r = commitImport(db, ex, { chatId: existing, selfName: 'Marina Duarte' })
    console.log(`import ${f}: ${r.added} novas, ${r.alreadyPresent} já existiam, ${r.unparsed.length} linhas não lidas`)
    for (const kind of ['index', 'embed'] as const) enqueue(db, kind, r.chatId, INDEX_VERSION.chunks)
  }
  const t0 = Date.now()
  await new JobRunner(db, handlers, () => engine).drain()
  const failed = db.prepare("SELECT kind, error FROM jobs WHERE status != 'done'").all()
  if (failed.length) throw new Error(`jobs did not finish: ${JSON.stringify(failed)}`)
  console.log(`indexes built in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  db.prepare("INSERT INTO settings (key, value) VALUES ('eval.stamp', ?)").run(stamp)
}

// fixture key -> message id, through the same identity the importer uses
const idOf = new Map<string, number>()
for (const { file, chat, keys } of manifest) {
  const ex = loadExport(join(dataDir, file))
  const chatId = db.prepare('SELECT id FROM chats WHERE name = ?').pluck().get(chat) as number
  const byLine = new Map(ex.parsed.messages.map((m, i) => [m.line, ex.ids[i]]))
  for (const [k, line] of Object.entries(keys)) {
    const id = db.prepare('SELECT id FROM messages WHERE chat_id = ? AND identity = ?').pluck().get(chatId, byLine.get(line)) as number | undefined
    if (id === undefined) throw new Error(`fixture message ${k} not found after import`)
    idOf.set(k, id)
  }
}

const KS = [1, 5, 10]
const results: Record<string, boolean[][]> = { 'fts (msg, OR)': [], 'fts (msg, AND)': [], 'fts (chunk)': [], embeddings: [], fused: [] }
const misses: string[] = []

for (const { q, expect } of questions) {
  const want = new Set(expect.map((k) => idOf.get(k)!))
  const r = await rank(db, engine, q, {}, TODAY)
  const chunkHas = (c: number) => (r.chunks.get(c) ?? []).some((m) => want.has(m))
  const msgHit = (list: number[]) => KS.map((k) => list.slice(0, k).some((m) => want.has(m)))
  const chunkHit = (list: number[]) => KS.map((k) => list.slice(0, k).some(chunkHas))
  const and = ftsSearch(db, parseQuery(q, TODAY).terms, r.filters, 200, 'and')
  const ftsChunks = r.fused.filter((c) => (r.chunks.get(c) ?? []).some((m) => r.ftsMessages.includes(m)))
  results['fts (msg, OR)'].push(msgHit(r.ftsMessages))
  results['fts (msg, AND)'].push(msgHit(and))
  results['fts (chunk)'].push(chunkHit(ftsChunks.sort((a, b) => firstFts(a) - firstFts(b))))
  results.embeddings.push(chunkHit(r.vectorChunks))
  results.fused.push(chunkHit(r.fused))
  if (!results.fused.at(-1)![1]) misses.push(q)

  function firstFts(c: number) {
    const ids = r.chunks.get(c) ?? []
    return Math.min(...ids.map((m) => r.ftsMessages.indexOf(m)).filter((i) => i >= 0))
  }
}

const pct = (xs: boolean[]) => `${((100 * xs.filter(Boolean).length) / xs.length).toFixed(0).padStart(3)}%`
console.log(`\nEngine: ${engineLabel}`)
console.log(`${questions.length} questions, ${db.prepare('SELECT count(*) FROM messages').pluck().get()} messages, ${db.prepare('SELECT count(*) FROM chunks').pluck().get()} chunks\n`)
console.log('retriever          ' + KS.map((k) => `R@${k}`.padStart(6)).join(''))
for (const [name, rows] of Object.entries(results)) {
  console.log(name.padEnd(19) + KS.map((_, i) => pct(rows.map((r) => r[i])).padStart(6)).join(''))
}
console.log('\nunits: fts (msg) ranks messages; fts (chunk), embeddings and fused rank chunks (~8-12 messages).')
if (!key) console.log('Embedding and fused numbers come from the FAKE engine: they measure word overlap, not meaning. Do not tune against them.')
if (misses.length) console.log(`\nfused misses at R@5:\n- ${misses.join('\n- ')}`)
db.close()
