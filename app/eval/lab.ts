// A headless bench for real conversations: builds a data folder with the real engine, writes what
// the app derived as plain files a reviewer can check against the messages, and runs questions.
//   node eval/lab.ts build --data <dir> --exports <dir with .txt/.zip> --self "<your name in the exports>"   (no --exports: just run waiting jobs)
//   node eval/lab.ts dump  --data <dir> --out <dir>
//   node eval/lab.ts ask   --data <dir> --questions <file.json: string[]> --out <file.json>
// Needs GEMINI_API_KEY for build and ask. The output holds private text: keep it out of the repo.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from '../src/core/db/open.ts'
import { commitImport, loadExport } from '../src/core/import/importer.ts'
import { listJobs, recover, retry } from '../src/core/jobs/queue.ts'
import { JobRunner } from '../src/core/jobs/runner.ts'
import { enqueueForChat, handlers } from '../src/core/indexing/handlers.ts'
import { INDEX_VERSION } from '../src/core/indexing/versions.ts'
import { chatMessages, promptLine } from '../src/core/indexing/messages.ts'
import { createGemini } from '../src/core/ai/gemini.ts'
import { GEMINI } from '../src/core/ai/models.ts'
import { usageRecorder, usageSummary } from '../src/core/ai/usage.ts'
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
// --extract-model / --enrich-model / --answer-model try another model without touching the app's defaults
const models = { ...GEMINI, extract: arg('extract-model') ?? GEMINI.extract, enrich: arg('enrich-model') ?? GEMINI.enrich, answer: arg('answer-model') ?? GEMINI.answer }
const engine = () => createGemini(process.env.GEMINI_API_KEY ?? fail('GEMINI_API_KEY is not set'), usageRecorder(db), models)
const printSpend = () => console.log('spend', JSON.stringify(usageSummary(db, null)))

async function build() {
  // without --exports it only runs the jobs that are waiting
  const dir = arg('exports')
  const selfName = arg('self') ?? null
  for (const f of !dir ? [] : readdirSync(dir).filter((f) => /\.(txt|zip)$/i.test(f))) {
    const ex = loadExport(join(dir!, f))
    const chatId = db.prepare('SELECT id FROM chats WHERE name = ?').pluck().get(ex.source.chatName) as number | undefined
    const r = commitImport(db, ex, { chatId, selfName })
    console.log(`import ${f}: +${r.added} (${r.alreadyPresent} já existiam, ${r.unparsed.length} linhas não lidas)`)
    enqueueForChat(db, r.chatId)
  }
  recover(db)
  for (const j of listJobs(db)) if (j.status === 'failed') retry(db, j.id)
  const t0 = Date.now()
  const e = engine()
  await new JobRunner(db, handlers, () => e).drain()
  console.log(`jobs in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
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
  const e = engine()
  const text = db.prepare(
    `SELECT m.id, m.at, m.body, p.display_name sender, c.name chat FROM messages m JOIN chats c ON c.id = m.chat_id
     LEFT JOIN participants p ON p.id = m.participant_id WHERE m.id IN (SELECT value FROM json_each(?)) ORDER BY m.at, m.ord`,
  )
  const lines = (ids: number[]) => (text.all(JSON.stringify(ids)) as { id: number; at: string; body: string; sender: string | null; chat: string }[]).map(promptLine)
  const results = []
  for (const question of questions) {
    let answer: Answer | null = null
    let sources: number[] = []
    for await (const ev of ask(db, e, question, {}, today())) {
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
db.close()
