// A headless bench for real conversations: builds a data folder with the real engine, writes what
// the app derived as plain files a reviewer can check against the messages, and runs questions.
//   node eval/lab.ts build --data <dir> --exports <dir with .txt/.zip> --self "<your name in the exports>"   (no --exports: just run waiting jobs; --sync: first queue what the current index versions need)
//   node eval/lab.ts dump  --data <dir> --out <dir>
//   node eval/lab.ts ask   --data <dir> --questions <file.json: string[]> --out <file.json>
// Needs GEMINI_API_KEY for build and ask, unless --mode local. The output holds private text: keep it out of the repo.
// Engine choice (build and ask): --mode nuvem|misto|local (default nuvem), --local-model <id> (every local
// chat call), --local-answer <id>, --local-embed <id>, --route resumo=local,extracao=nuvem,... (misto only), --tier flex (cloud background calls).
// --engine openrouter: every chat call to OpenRouter (OPENROUTER_API_KEY), embeddings local; options in eval/openrouter.ts.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from '../src/core/db/open.ts'
import { commitImport, loadExport } from '../src/core/import/importer.ts'
import { storeExportMedia } from '../src/core/media/fromExport.ts'
import { setMediaRoot } from '../src/core/media/store.ts'
import { listJobs, recover, retry } from '../src/core/jobs/queue.ts'
import { JobRunner } from '../src/core/jobs/runner.ts'
import { enqueueForChat, ensureEmbeddings, handlers, syncJobs } from '../src/core/indexing/handlers.ts'
import { INDEX_VERSION } from '../src/core/indexing/versions.ts'
import { chatMessages, promptLine } from '../src/core/indexing/messages.ts'
import { createGemini } from '../src/core/ai/gemini.ts'
import { GEMINI } from '../src/core/ai/models.ts'
import type { AiEngine } from '../src/core/ai/engine.ts'
import { ENGINE_MODES, LOCAL_MODELS, MIXED, type EngineMode } from '../src/core/ai/mode.ts'
import { mixedEngine, type Route, type Routing } from '../src/core/ai/mixed.ts'
import { createLocalEngine } from '../src/core/ai/local/engine.ts'
import { LocalHost } from '../src/core/ai/local/host.ts'
import { usageRecorder, usageSummary } from '../src/core/ai/usage.ts'
import { openRouterBench } from './openrouter.ts'
import { ask, type Answer } from '../src/core/search/ask.ts'
import { listPeople } from '../src/core/people/identity.ts'
import { aboutOf, listMentioned, mentionedFacts, personFacts, type StoredFact } from '../src/core/people/derived.ts'
import { suggestJoins } from '../src/core/people/joins.ts'

const [command, ...rest] = process.argv.slice(2)
const arg = (name: string) => {
  const i = rest.indexOf(`--${name}`)
  return i < 0 ? undefined : rest[i + 1]
}
const must = (name: string) => arg(name) ?? fail(`missing --${name}`)
function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const today = () => new Date().toLocaleDateString('sv-SE')
const db = openDb(join(must('data'), 'recall.db'))
setMediaRoot(join(must('data'), 'midia'))
// --extract-model / --enrich-model / --answer-model try another model without touching the app's defaults
const models = { ...GEMINI, extract: arg('extract-model') ?? GEMINI.extract, enrich: arg('enrich-model') ?? GEMINI.enrich, answer: arg('answer-model') ?? GEMINI.answer }
const mode = (arg('mode') ?? 'nuvem') as EngineMode
if (!ENGINE_MODES.includes(mode)) fail(`--mode: ${ENGINE_MODES.join(' | ')}`)
const localModel = arg('local-model')
const localChoice = { ...LOCAL_MODELS, ...(localModel ? { answer: localModel, extract: localModel, enrich: localModel } : {}), ...(arg('local-embed') ? { embed: arg('local-embed')! } : {}), ...(arg('local-answer') ? { answer: arg('local-answer')! } : {}) }
const routing: Routing = { ...MIXED.routing, ...Object.fromEntries((arg('route') ?? '').split(',').filter(Boolean).map((kv) => kv.split('=') as [keyof Routing, Route])) }
let host: LocalHost | null = null
const cloud = (tier?: 'flex') => createGemini(process.env.GEMINI_API_KEY ?? fail('GEMINI_API_KEY is not set'), usageRecorder(db), models, { tier })
const local = () => createLocalEngine((host ??= new LocalHost()), localChoice, usageRecorder(db))
/** The same engines the app builds for a mode (src/core/ai/mode.ts), with the overrides above. */
function engine(): AiEngine {
  if (arg('engine') === 'openrouter') return openRouterBench(db, must('data'), arg, local)
  if (mode === 'nuvem') return cloud(arg('tier') === 'flex' ? 'flex' : undefined)
  if (mode === 'local') return local()
  const background = cloud(arg('tier') === 'standard' ? undefined : 'flex')
  const answers = cloud()
  return mixedEngine({ nuvem: { ...background, embed: answers.embed, answerStream: answers.answerStream }, local: local() }, routing)
}
console.log(`engine: ${arg('engine') === 'openrouter' ? 'openrouter ' : ''}${mode}${mode === 'misto' ? ` ${JSON.stringify(routing)}` : ''}${mode !== 'nuvem' ? ` local ${JSON.stringify(localChoice)}` : ''}`)
const printSpend = () => console.log('spend', JSON.stringify(usageSummary(db, null)))

async function build() {
  // without --exports it only runs the jobs that are waiting
  const dir = arg('exports')
  const selfName = arg('self') ?? null
  for (const f of !dir ? [] : readdirSync(dir).filter((f) => /\.(txt|zip)$/i.test(f))) {
    const ex = loadExport(join(dir!, f))
    const chatId = db.prepare('SELECT id FROM chats WHERE name = ?').pluck().get(ex.source.chatName) as number | undefined
    const r = commitImport(db, ex, { chatId, selfName })
    const media = storeExportMedia(db, join(dir!, f), ex.parsed.messages, r.messageIds)
    console.log(`import ${f}: +${r.added} (${r.alreadyPresent} já existiam, ${r.unparsed.length} linhas não lidas, ${media.stored} arquivos de mídia)`)
    enqueueForChat(db, r.chatId)
  }
  // --only-chat <id>: every export is imported (message ids stay those of a full build, which the gold
  // files cite), but only that chat is read, to try a change on one chat first
  if (arg('only-chat')) db.prepare("DELETE FROM jobs WHERE chat_id IS NOT NULL AND chat_id != ? AND status = 'queued'").run(Number(arg('only-chat')))
  // --sync, as the app does on start: an older data folder gets the jobs of the current versions
  if (rest.includes('--sync')) syncJobs(db)
  recover(db)
  for (const j of listJobs(db)) if (j.status === 'failed') retry(db, j.id)
  const t0 = Date.now()
  const e = engine()
  // as the app does on start: vectors of the current embedding model for everything
  ensureEmbeddings(db, e)
  // with timing per kind of job, to report speed
  const secs: Record<string, number> = {}
  const timed = Object.fromEntries(
    Object.entries(handlers).map(([kind, h]) => [
      kind,
      async (...a: Parameters<typeof h>) => {
        const t = Date.now()
        try {
          await h(...a)
        } finally {
          secs[kind] = (secs[kind] ?? 0) + (Date.now() - t) / 1000
        }
      },
    ]),
  ) as typeof handlers
  await new JobRunner(db, timed, () => e).drain()
  console.log(`jobs in ${((Date.now() - t0) / 1000).toFixed(0)}s`, JSON.stringify(secs))
  for (const j of listJobs(db)) console.log(`  ${j.kind} chat ${j.chat_id}: ${j.status}${j.error ? ` (${j.error})` : ''}`)
  printSpend()
}

function dump() {
  const out = must('out')
  mkdirSync(out, { recursive: true })
  const chats = db.prepare('SELECT id, name, kind FROM chats ORDER BY id').all() as { id: number; name: string; kind: string }[]
  const cite = (json: string) => (JSON.parse(json) as number[]).map((id) => `m${id}`).join(' ')
  for (const c of chats) {
    const slug = `chat${c.id}`
    writeFileSync(join(out, `${slug}-messages.txt`), `Conversa "${c.name}" (${c.kind})\n` + chatMessages(db, c.id).map(promptLine).join('\n') + '\n')
    const rows = (sql: string, v: number) => db.prepare(sql).all(c.id, v) as Record<string, string>[]
    const summaries = rows('SELECT period, text, source_message_ids ids FROM summaries WHERE chat_id = ? AND version = ? AND length(period) = 7 ORDER BY period', INDEX_VERSION.summaries)
    const facts = rows(
      `SELECT f.id, f.at period, coalesce(p.display_name, f.subject || ' (mencionada)') about, '[' || f.category || ' ' || f.importance || '] ' || f.text text, f.source_message_ids ids FROM facts f LEFT JOIN participants p ON p.id = f.participant_id
       WHERE f.chat_id = ? AND f.version = ? ORDER BY f.at, f.id`,
      INDEX_VERSION.extract,
    )
    const events = rows('SELECT id, period, date, title, summary || \' (\' || importance || \'; \' || people || \')\' summary, source_message_ids ids FROM events WHERE chat_id = ? AND version = ? ORDER BY date, id', INDEX_VERSION.extract)
    writeFileSync(
      join(out, `${slug}-derived.md`),
      [
        `# ${c.name}`,
        `## Resumos (${summaries.length})`,
        ...summaries.map((s) => `- ${s.period}: ${s.text} [${cite(s.ids)}]`),
        `## Fatos (${facts.length})`,
        ...facts.map((f) => `- F${f.id} (${f.period}) sobre ${f.about}: ${f.text} [${cite(f.ids)}]`),
        `## Acontecimentos (${events.length})`,
        ...events.map((e) => `- E${e.id} ${e.date}: ${e.title}. ${e.summary} [${cite(e.ids)}]`),
      ].join('\n') + '\n',
    )
  }
  // each person as their sheet shows them: the text about them, what holds today, and what changed
  const sheet = (name: string, key: string, facts: StoredFact[]) => {
    const fact = (f: StoredFact) => `- F${f.id} (${f.at}) [${f.category} ${f.importance}] ${f.text} [${f.messageIds.map((id) => `m${id}`).join(' ')}]${f.replacedBy ? ` -> substituído por F${f.replacedBy}` : ''}`
    const about = aboutOf(db, key)
    return [`# ${name} (${key})`, about ? `Sobre: ${about.text}${about.nameHint ? ` (nome sugerido: ${about.nameHint})` : ''}` : 'Sobre: (sem texto)', '## Vale hoje', ...facts.filter((f) => !f.replacedBy).map(fact), '## Antes (mudou)', ...facts.filter((f) => f.replacedBy).map(fact), ''].join('\n')
  }
  writeFileSync(
    join(out, 'people.md'),
    [...listPeople(db).map((p) => sheet(p.isSelf ? `${p.name} (você)` : p.name, p.key, personFacts(db, p.key))), ...listMentioned(db).map((m) => sheet(`${m.name} (só citada)`, m.key, mentionedFacts(db, m.key)))].join('\n'),
  )
  writeFileSync(join(out, 'people.json'), JSON.stringify({ people: listPeople(db), joinSuggestions: suggestJoins(db) }, null, 1))
  console.log(`wrote ${chats.length} chats to ${out}`)
}

async function runAsk() {
  const questions = JSON.parse(readFileSync(must('questions'), 'utf8')) as string[]
  const real = engine()
  // --context-only: retrieval alone, nothing generated (free; for eval/retrieval.ts)
  const e: AiEngine = rest.includes('--context-only') ? { ...real, answerStream: async function* () {} } : real
  const text = db.prepare(
    `SELECT m.id, m.at, m.body, p.display_name sender, c.name chat FROM messages m JOIN chats c ON c.id = m.chat_id
     LEFT JOIN participants p ON p.id = m.participant_id WHERE m.id IN (SELECT value FROM json_each(?)) ORDER BY m.at, m.ord`,
  )
  const lines = (ids: number[]) => (text.all(JSON.stringify(ids)) as { id: number; at: string; body: string; sender: string | null; chat: string }[]).map(promptLine)
  const results = []
  for (const question of questions) {
    let answer: Answer | null = null
    let sources: number[] = []
    // speed as the reader sees it: question asked to first text shown, and to the end
    const t0 = Date.now()
    let firstTextMs: number | null = null
    for await (const ev of ask(db, e, question, {}, today())) {
      if (ev.type === 'delta') firstTextMs ??= Date.now() - t0
      if (ev.type === 'sources') sources = ev.messageIds
      if (ev.type === 'done') answer = ev.answer
    }
    const a = answer!
    results.push({
      question,
      kind: a.kind,
      answer: a.kind === 'resposta' ? a.segments.map((s) => `${s.text.trim()} ${s.cites.map((c) => `[m${c}]`).join('')}`).join(' ') : a.kind === 'contagem' ? `${a.messageIds.length} mensagens com "${a.term}"` : '(não encontrou resposta)',
      cited: a.kind === 'resposta' ? lines([...new Set(a.segments.flatMap((s) => s.cites))]) : [],
      contextMessageIds: sources,
      firstTextMs,
      totalMs: Date.now() - t0,
      // why nothing was answered: a refusal, or an error (no text of the answer)
      ...(a.kind === 'proximas' ? { reason: a.reason, detail: a.detail?.slice(0, 160) } : {}),
    })
    console.log(`${a.kind}: ${question}`)
  }
  writeFileSync(must('out'), JSON.stringify(results, null, 1))
  printSpend()
}

if (command === 'build') await build()
else if (command === 'dump') dump()
else if (command === 'ask') await runAsk()
else fail('use: build | dump | ask')
await (host as LocalHost | null)?.stop()
db.close()
