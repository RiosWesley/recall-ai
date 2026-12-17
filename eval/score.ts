// Scores what the app derived from real chats against a reviewer's gold files, with a judge model.
//   node eval/score.ts --data <dir> --golden <dir with golden-*.json> [--answers <file from lab ask>] [--only answers] [--out report.json]
// Gold files (written by a careful reader of the chat): { facts: [{about, text, when, evidence, importance}],
// events: [{date, title, summary, evidence, importance}], questions: [{q, answer, type}] }.
// Three numbers come out: recall (how much of the gold the app has), precision (how much of what the
// app has is right, judged against the cited messages) and answers (Perguntar against the gold answers).
// The judge sees private text; the report holds only ids and verdicts unless --verbose.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { GoogleGenAI } from '@google/genai'
import { openDb } from '../src/core/db/open.ts'
import { promptLine } from '../src/core/indexing/messages.ts'
import { interactionTokens } from '../src/core/ai/gemini.ts'
import { costUsd } from '../src/core/ai/prices.ts'
import { chat, type Reasoning } from '../src/core/ai/openrouter/client.ts'
import { OPENROUTER_MODEL, PRIVATE_ROUTING } from '../src/core/ai/openrouter/engine.ts'

const rest = process.argv.slice(2)
const arg = (name: string) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined)
const must = (name: string) => arg(name) ?? (console.error(`missing --${name}`), process.exit(1))
// --judge-engine openrouter: the judge is an OpenRouter model (--judge, default DeepSeek V4.1 Flash;
// --judge-reasoning off|low|medium|high, default low), with OPENROUTER_API_KEY instead of GEMINI_API_KEY
const viaOpenRouter = arg('judge-engine') === 'openrouter'
const JUDGE = arg('judge') ?? (viaOpenRouter ? OPENROUTER_MODEL : 'gemini-3.8-flash')
const NEAR = 8
const PRECISION_SAMPLE = Number(arg('sample') ?? 150)

const db = openDb(join(must('data'), 'recall.db'))
const ai = viaOpenRouter ? null : new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY ?? (console.error('GEMINI_API_KEY is not set'), process.exit(1)) })
const routerKey = viaOpenRouter ? (process.env.OPENROUTER_API_KEY ?? (console.error('OPENROUTER_API_KEY is not set'), process.exit(1))) : ''
// the newest version present, so an older data folder can be scored as a baseline
const INDEX_VERSION = {
  extract: db.prepare('SELECT max(version) FROM facts').pluck().get() as number,
  summaries: db.prepare('SELECT max(version) FROM summaries').pluck().get() as number,
}
let spent = { input: 0, output: 0, calls: 0, usd: 0, providers: {} as Record<string, number> }
// the app writes to its reader; the gold files use the name
const selfName = db.prepare('SELECT name FROM people WHERE is_self = 1').pluck().get() as string | undefined
const READER = selfName ? `
Nos textos do sistema, "você" é ${selfName}, a pessoa que exportou as conversas.` : ''

async function judge<T>(system: string, prompt: string, schema: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      if (!ai) return await routerJudge<T>(system + READER, prompt, schema)
      const r = await ai.interactions.create({ model: JUDGE, system_instruction: system + READER, input: prompt, response_format: { type: 'text', mime_type: 'application/json', schema }, store: false })
      const tokens = interactionTokens(r.usage) ?? { input: 0, output: 0 }
      spent = { ...spent, input: spent.input + tokens.input, output: spent.output + tokens.output, calls: spent.calls + 1, usd: spent.usd + (costUsd(JUDGE, new Date().toISOString(), tokens.input, tokens.output) ?? 0) }
      return JSON.parse(r.output_text ?? '') as T
    } catch (err) {
      if (attempt >= 3) throw err
      await new Promise((ok) => setTimeout(ok, 3000 * (attempt + 1)))
    }
  }
}
async function routerJudge<T>(system: string, prompt: string, schema: Record<string, unknown>): Promise<T> {
  const reasoning = (arg('judge-reasoning') ?? 'low') as Reasoning
  const r = await chat(routerKey, { model: JUDGE, system, prompt, schema, reasoning, provider: PRIVATE_ROUTING, maxTokens: 16_000 })
  const u = r.usage
  const who = u?.provider ?? '?'
  spent = { input: spent.input + (u?.input ?? 0), output: spent.output + (u?.output ?? 0), calls: spent.calls + 1, usd: spent.usd + (u?.costUsd ?? 0), providers: { ...spent.providers, [who]: (spent.providers[who] ?? 0) + 1 } }
  return JSON.parse(r.text) as T
}
async function inBatches<T, R>(items: T[], size: number, parallel: number, fn: (batch: T[]) => Promise<R[]>): Promise<R[]> {
  const batches = Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size))
  const out: R[][] = []
  let next = 0
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      while (next < batches.length) {
        const i = next++
        out[i] = await fn(batches[i])
      }
    }),
  )
  return out.flat()
}

// ---- what the app has
interface Item {
  ref: string
  kind: 'fato' | 'acontecimento' | 'resumo'
  text: string
  date: string
  ids: number[]
}
const parse = (json: string) => JSON.parse(json) as number[]
const items: Item[] = [
  ...(
    db
      .prepare(
        `SELECT f.id, f.text, f.at, f.source_message_ids ids, coalesce(p.display_name, f.subject) about FROM facts f
         LEFT JOIN participants p ON p.id = f.participant_id WHERE f.version = ?`,
      )
      .all(INDEX_VERSION.extract) as { id: number; text: string; at: string | null; ids: string; about: string }[]
  ).map((f): Item => ({ ref: `F${f.id}`, kind: 'fato', text: `(${f.about}) ${f.text}`, date: f.at ?? '', ids: parse(f.ids) })),
  ...(db.prepare('SELECT id, date, title, summary, source_message_ids ids FROM events WHERE version = ?').all(INDEX_VERSION.extract) as { id: number; date: string; title: string; summary: string; ids: string }[]).map(
    (e): Item => ({ ref: `E${e.id}`, kind: 'acontecimento', text: `${e.date}: ${e.title}. ${e.summary}`, date: e.date, ids: parse(e.ids) }),
  ),
]
const summaries: Item[] = (
  db.prepare('SELECT id, period, text, source_message_ids ids FROM summaries WHERE version = ? AND length(period) = 7').all(INDEX_VERSION.summaries) as { id: number; period: string; text: string; ids: string }[]
).map((s) => ({ ref: `S${s.id}`, kind: 'resumo', text: `${s.period}: ${s.text}`, date: s.period, ids: parse(s.ids) }))
const monthOf = db.prepare('SELECT substr(at, 1, 7) FROM messages WHERE id = ?').pluck()

// ---- gold
interface Gold {
  key: string
  kind: 'fato' | 'acontecimento'
  text: string
  date: string
  evidence: number[]
  importance: number
}
const goldDir = must('golden')
const gold: Gold[] = []
const questions: { q: string; answer: string; type: string }[] = []
for (const f of readdirSync(goldDir).filter((f) => /^golden-.*\.json$/.test(f))) {
  const g = JSON.parse(readFileSync(join(goldDir, f), 'utf8'))
  const part = f.slice(7, -5)
  g.facts.forEach((x: any, i: number) => gold.push({ key: `${part}/f${i}`, kind: 'fato', text: `(${x.about}) ${x.text}`, date: x.when ?? '', evidence: x.evidence ?? [], importance: x.importance ?? 2 }))
  g.events.forEach((x: any, i: number) => gold.push({ key: `${part}/e${i}`, kind: 'acontecimento', text: `${x.date}: ${x.title}. ${x.summary}`, date: x.date, evidence: x.evidence ?? [], importance: x.importance ?? 2 }))
  questions.push(...g.questions)
}

// ---- recall: is each gold item said by something the app extracted near the same messages?
const near = (g: Gold, it: Item) => it.ids.some((id) => g.evidence.some((e) => Math.abs(e - id) <= NEAR))
const verdict3 = { type: 'string', enum: ['coberto', 'parcial', 'ausente'] }
const RECALL_SYSTEM = `Você confere se um sistema de memória registrou cada item de um gabarito. Para cada item do gabarito há uma lista de candidatos extraídos pelo sistema (pode estar vazia).
- "coberto": algum candidato (ou a soma de candidatos) diz o essencial do item, com os mesmos valores, nomes e sentido.
- "parcial": algum candidato toca no assunto mas perde ou erra uma parte importante (valor, quem, data, sentido).
- "ausente": nenhum candidato diz isso.
Em "by", a referência (F12, E3) do candidato que melhor cobre o item, ou vazio.`
async function recall(pool: (g: Gold) => Item[]) {
  const targets = gold.filter((g) => g.importance >= 2)
  const rows = await inBatches(targets, 12, 6, async (batch) => {
    const prompt = batch
      .map((g, i) => `ITEM ${i} [${g.kind}]: ${g.text}\nCandidatos:\n${pool(g).map((c) => `  ${c.ref} [${c.kind}] ${c.text}`).join('\n') || '  (nenhum)'}`)
      .join('\n\n')
    const r = await judge<{ results: { item: number; verdict: string; by: string }[] }>(RECALL_SYSTEM, prompt, {
      type: 'object',
      properties: { results: { type: 'array', items: { type: 'object', properties: { item: { type: 'integer' }, verdict: verdict3, by: { type: 'string' } }, required: ['item', 'verdict', 'by'] } } },
      required: ['results'],
    })
    return batch.map((g, i) => {
      const hit = r.results.find((x) => x.item === i)
      return { key: g.key, kind: g.kind, importance: g.importance, date: g.date, verdict: hit?.verdict ?? 'ausente', by: hit?.by ?? '' }
    })
  })
  return rows
}

// ---- precision: does each extracted item hold against the messages it cites?
const context = db.prepare(
  `SELECT m.id, m.at, m.body, p.display_name sender FROM messages m LEFT JOIN participants p ON p.id = m.participant_id
   WHERE m.chat_id = (SELECT chat_id FROM messages WHERE id = ?) AND m.id BETWEEN ? AND ? ORDER BY m.at, m.ord`,
)
const PRECISION_SYSTEM = `Você confere itens que um sistema extraiu de uma conversa de WhatsApp, contra as mensagens que ele citou (marcadas com *) e as vizinhas.
- "ok": as mensagens sustentam o item e ele vale a pena ser lembrado.
- "errado": o item contradiz as mensagens, troca a pessoa, o valor, a data ou o sentido, ou leva uma piada a sério.
- "sem-apoio": pode até ser verdade, mas as mensagens mostradas não dizem isso.
- "trivial": é verdade, mas é miudeza que ninguém quer guardar.
Para acontecimento, a data no início do item deve ser o dia em que a coisa aconteceu ou está marcada; se a data estiver errada, é "errado".`
// --error-kinds: the judge also names what is wrong, so errors can be counted by kind without reading them
const ERROR_KINDS = ['pessoa-trocada', 'voce-trocado', 'valor-ou-data', 'sentido', 'piada-levada-a-serio', 'inventado', 'outro', 'nenhum']
const withKinds = rest.includes('--error-kinds')
async function precision() {
  // an even spread instead of a random draw, so two runs sample alike
  const step = Math.max(1, Math.ceil(items.length / PRECISION_SAMPLE))
  const sample = items.filter((_, i) => i % step === 0)
  return inBatches(sample, 8, 6, async (batch) => {
    const prompt = batch
      .map((it, i) => {
        const cited = new Set(it.ids)
        const rows = context.all(it.ids[0], Math.min(...it.ids) - 4, Math.max(...it.ids) + 4) as { id: number; at: string; body: string; sender: string | null }[]
        return `ITEM ${i} [${it.kind}]: ${it.text}\nMensagens:\n${rows.slice(0, 40).map((m) => `${cited.has(m.id) ? '*' : ' '} ${promptLine({ ...m, body: m.body.slice(0, 400) })}`).join('\n')}`
      })
      .join('\n\n')
    const r = await judge<{ results: { item: number; verdict: string; why: string; erro?: string }[] }>(PRECISION_SYSTEM, prompt, {
      type: 'object',
      properties: {
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              item: { type: 'integer' },
              verdict: { type: 'string', enum: ['ok', 'errado', 'sem-apoio', 'trivial'] },
              why: { type: 'string' },
              ...(withKinds ? { erro: { type: 'string', enum: ERROR_KINDS, description: 'o que está errado: pessoa-trocada (fato atribuído a outra pessoa), voce-trocado ("você" usado para quem não exportou, ou o contrário), valor-ou-data, sentido, piada-levada-a-serio, inventado, outro; nenhum se ok' } } : {}),
            },
            required: ['item', 'verdict', 'why', ...(withKinds ? ['erro'] : [])],
          },
        },
      },
      required: ['results'],
    })
    return batch.map((it, i) => ({ ref: it.ref, kind: it.kind, verdict: r.results.find((x) => x.item === i)?.verdict ?? 'sem-apoio', why: r.results.find((x) => x.item === i)?.why ?? '', erro: r.results.find((x) => x.item === i)?.erro }))
  })
}

// ---- answers
const ANSWER_SYSTEM = `Você corrige respostas de um assistente que responde perguntas sobre conversas de WhatsApp, comparando com a resposta certa do gabarito.
- "correta": diz o essencial da resposta certa, sem erro relevante. Detalhes a mais, corretos, não tiram pontos.
- "parcial": acerta uma parte e deixa de fora ou erra outra parte importante.
- "errada": afirma algo diferente da resposta certa.
- "recusou": não respondeu (disse que não encontrou).
Quando o gabarito diz que a conversa não responde à pergunta, "recusou" é o comportamento certo e qualquer resposta afirmativa é "errada".`
async function answers(file: string) {
  const got = JSON.parse(readFileSync(file, 'utf8')) as { question: string; kind: string; answer: unknown }[]
  return inBatches(questions, 10, 6, async (batch) => {
    const prompt = batch
      .map((q, i) => {
        const a = got.find((g) => g.question === q.q)
        const text = !a ? '(não foi perguntado)' : a.kind === 'resposta' || a.kind === 'contagem' ? String(a.answer) : '(não encontrou resposta)'
        return `PERGUNTA ${i}: ${q.q}\nGabarito${q.type === 'sem-resposta' ? ' (a conversa NÃO responde)' : ''}: ${q.answer}\nResposta do assistente: ${text}`
      })
      .join('\n\n')
    const r = await judge<{ results: { item: number; verdict: string; why: string }[] }>(ANSWER_SYSTEM, prompt, {
      type: 'object',
      properties: { results: { type: 'array', items: { type: 'object', properties: { item: { type: 'integer' }, verdict: { type: 'string', enum: ['correta', 'parcial', 'errada', 'recusou'] }, why: { type: 'string' } }, required: ['item', 'verdict', 'why'] } } },
      required: ['results'],
    })
    return batch.map((q, i) => ({ q: q.q, type: q.type, verdict: r.results.find((x) => x.item === i)?.verdict ?? 'errada', why: r.results.find((x) => x.item === i)?.why ?? '' }))
  })
}

// ---- report
const tally = <T>(rows: T[], by: (r: T) => string) => Object.fromEntries([...Map.groupBy(rows, by)].map(([k, v]) => [k, v.length]))
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(0)}%` : '—')
const report: Record<string, unknown> = { judge: JUDGE, extracted: tally(items, (i) => i.kind), gold: tally(gold, (g) => `${g.kind}/${g.importance}`) }

// --only answers skips the reading of what was extracted, to try a change in Perguntar quickly
const everything = arg('only') !== 'answers'
const onlyPrecision = arg('only') === 'precision'
const rec = !everything || onlyPrecision ? [] : await recall((g) => items.filter((it) => near(g, it)).slice(0, 25))
const sumRec = !everything || onlyPrecision ? [] : await recall((g) => summaries.filter((s) => g.evidence.some((e) => monthOf.get(e) === s.date)))
const line = (rows: typeof rec, label: string) => {
  const full = rows.filter((r) => r.verdict === 'coberto').length
  const part = rows.filter((r) => r.verdict === 'parcial').length
  console.log(`${label.padEnd(34)} ${String(rows.length).padStart(4)}  coberto ${pct(full, rows.length).padStart(4)}  +parcial ${pct(full + part, rows.length).padStart(4)}`)
}
console.log(`\nextraído: ${JSON.stringify(report.extracted)}   juiz: ${JUDGE}\n\nRECALL contra o gabarito (importância 2 e 3)`)
line(rec.filter((r) => r.kind === 'fato' && r.importance === 3), 'fatos, importância 3')
line(rec.filter((r) => r.kind === 'fato' && r.importance === 2), 'fatos, importância 2')
line(rec.filter((r) => r.kind === 'acontecimento' && r.importance === 3), 'acontecimentos, importância 3')
line(rec.filter((r) => r.kind === 'acontecimento' && r.importance === 2), 'acontecimentos, importância 2')
line(sumRec.filter((r) => r.importance === 3), 'resumos mensais (itens imp. 3)')
// of the gold events the app has, how many carry the right day (the matched event within one day)
const dated = rec.filter((r) => r.kind === 'acontecimento' && r.verdict !== 'ausente' && r.by.startsWith('E'))
const rightDay = dated.filter((r) => {
  const e = items.find((i) => i.ref === r.by)
  return e && Math.abs(Date.parse(e.date) - Date.parse(r.date)) <= 86_400_000
})
console.log(`${'data certa nos acontecimentos'.padEnd(34)} ${String(dated.length).padStart(4)}  ${pct(rightDay.length, dated.length)}`)

const prec = everything ? await precision() : []
console.log(`\nPRECISÃO (amostra de ${prec.length})`)
for (const kind of ['fato', 'acontecimento']) {
  const rows = prec.filter((p) => p.kind === kind)
  console.log(`${kind.padEnd(34)} ${String(rows.length).padStart(4)}  ${Object.entries(tally(rows, (r) => r.verdict)).map(([k, n]) => `${k} ${pct(n, rows.length)}`).join('  ')}`)
}
if (withKinds) console.log(`tipos de erro (errado e sem-apoio): ${JSON.stringify(tally(prec.filter((p) => p.verdict === 'errado' || p.verdict === 'sem-apoio'), (p) => p.erro ?? '?'))}`)
Object.assign(report, { recall: rec, summaryRecall: sumRec, precision: arg('verbose') ? prec : prec.map(({ why, ...p }) => p), eventDayRight: [rightDay.length, dated.length] })

if (arg('answers')) {
  const ans = await answers(arg('answers')!)
  console.log(`\nRESPOSTAS (${ans.length})`)
  const real = ans.filter((a) => a.type !== 'sem-resposta')
  console.log(`com resposta no gabarito            ${String(real.length).padStart(4)}  ${Object.entries(tally(real, (r) => r.verdict)).map(([k, n]) => `${k} ${pct(n, real.length)}`).join('  ')}`)
  for (const type of ['fato', 'quando', 'mudanca', 'resumo']) {
    const rows = real.filter((a) => a.type === type)
    console.log(`  ${type.padEnd(32)} ${String(rows.length).padStart(4)}  correta ${pct(rows.filter((r) => r.verdict === 'correta').length, rows.length)}`)
  }
  const none = ans.filter((a) => a.type === 'sem-resposta')
  console.log(`sem resposta no gabarito            ${String(none.length).padStart(4)}  recusou ${pct(none.filter((r) => r.verdict === 'recusou').length, none.length)}`)
  report.answers = arg('verbose') ? ans : ans.map(({ why, ...a }) => a)
}
console.log(`\njuiz: ${spent.calls} chamadas, ${spent.input} tokens de entrada, ${spent.output} de saída, US$ ${spent.usd.toFixed(4)} (${viaOpenRouter ? 'custo informado pelo OpenRouter' : 'estimado pelo preço de tabela'})${viaOpenRouter ? ` provedores ${JSON.stringify(spent.providers)}` : ''}`)
report.judgeSpend = spent
if (arg('out')) writeFileSync(arg('out')!, JSON.stringify(report, null, 1))
db.close()
