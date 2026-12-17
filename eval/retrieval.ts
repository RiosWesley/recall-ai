// Free retrieval check for Perguntar: did the context handed to the answer model hold the messages
// the gold answer rests on? Reads the output of `lab.ts ask` and the gold files; no model calls.
//   node eval/retrieval.ts --answers <file from lab ask> --golden <dir with golden-*.json>
// Prints numbers only.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values: opt } = parseArgs({ options: { answers: { type: 'string' }, golden: { type: 'string' } } })
if (!opt.answers || !opt.golden) throw new Error('use: --answers <file> --golden <dir>')

const got = JSON.parse(readFileSync(opt.answers, 'utf8')) as { question: string; contextMessageIds: number[] }[]
const gold = readdirSync(opt.golden)
  .filter((f) => /^golden-.*\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(join(opt.golden!, f), 'utf8')).questions as { q: string; evidence?: number[]; type: string }[]).filter((q) => q.type !== 'sem-resposta' && q.evidence?.length))

let any = 0
let share = 0
let asked = 0
for (const q of gold) {
  const a = got.find((g) => g.question === q.q)
  if (!a) continue
  asked++
  const ctx = new Set(a.contextMessageIds)
  const found = q.evidence!.filter((id) => ctx.has(id)).length
  if (found) any++
  share += found / q.evidence!.length
}
const pct = (n: number) => `${((100 * n) / (asked || 1)).toFixed(0)}%`
console.log(`perguntas com prova no gabarito: ${asked}  contexto com alguma prova: ${pct(any)}  provas no contexto (média): ${pct(share)}`)
