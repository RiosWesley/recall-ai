// Measures media reading on the invented set in eval/media (make.ps1 builds it; cases.json says
// what each reading must keep), with the same engine code the app uses.
//   node eval/media.ts --mode local                 (Gemma 4 E4B + projector, needs the local engine and ffmpeg)
//   node eval/media.ts --mode nuvem [--tier flex]   (Gemini; needs GEMINI_API_KEY)
//   [--only <file prefix>] [--show]                 (--show prints each reading)
// Prints, per file: facts kept, forbidden phrases found, seconds; and the spend recorded.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from '../src/core/db/open.ts'
import { createGemini } from '../src/core/ai/gemini.ts'
import { createLocalEngine } from '../src/core/ai/local/engine.ts'
import { LocalHost } from '../src/core/ai/local/host.ts'
import { LOCAL_MODELS } from '../src/core/ai/mode.ts'
import { usageRecorder, usageSummary } from '../src/core/ai/usage.ts'
import { mediaKindOf } from '../src/core/media/attachments.ts'
import { norm } from '../src/core/text.ts'
import type { AiEngine } from '../src/core/ai/engine.ts'

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? undefined : (process.argv[i + 1] ?? '')
}
const mode = arg('mode') ?? 'local'
const show = process.argv.includes('--show')
const dir = join(import.meta.dirname, 'media')
const { cases } = JSON.parse(readFileSync(join(dir, 'cases.json'), 'utf8')) as { cases: { file: string; kind: string; facts: string[][]; forbidden?: string[] }[] }

const db = openDb(':memory:')
let host: LocalHost | null = null
const engine: AiEngine =
  mode === 'local'
    ? createLocalEngine((host = new LocalHost()), LOCAL_MODELS, usageRecorder(db))
    : createGemini(process.env.GEMINI_API_KEY ?? '', usageRecorder(db), undefined, { tier: arg('tier') === 'flex' ? 'flex' : 'standard' })

let kept = 0
let all = 0
let wrong = 0
const started = Date.now()
try {
  for (const c of cases.filter((c) => !arg('only') || c.file.startsWith(arg('only')!))) {
    const kind = mediaKindOf(c.file)!
    const t = Date.now()
    let text = ''
    try {
      text = (await engine.readMedia!({ kind: kind.type, path: join(dir, 'files', c.file), mime: kind.mime })).text
    } catch (err) {
      text = ''
      console.log(`${c.file}: ERRO ${err instanceof Error ? err.message : String(err)}`)
    }
    const seconds = (Date.now() - t) / 1000
    const n = norm(text)
    const hits = c.facts.filter((alts) => alts.some((a) => n.includes(norm(a))))
    const bad = (c.forbidden ?? []).filter((f) => n.includes(norm(f)))
    kept += hits.length
    all += c.facts.length
    wrong += bad.length
    console.log(`${c.file.padEnd(26)} ${c.kind.padEnd(6)} ${hits.length}/${c.facts.length}${bad.length ? `  ERRADO: ${bad.join(', ')}` : ''}  ${seconds.toFixed(1)} s`)
    const missing = c.facts.filter((f) => !hits.includes(f)).map((f) => f[0])
    if (missing.length) console.log(`    faltou: ${missing.join(', ')}`)
    if (show) console.log(`    ${text.replace(/\n/g, '\n    ')}`)
  }
} finally {
  await host?.stop()
}
const u = usageSummary(db, null).total
console.log(`\n${mode}${arg('tier') ? ` (${arg('tier')})` : ''}: ${kept}/${all} fatos (${Math.round((100 * kept) / all)}%), ${wrong} errados, ${((Date.now() - started) / 1000).toFixed(1)} s no total`)
console.log(`gasto: ${u.calls} chamadas, ${u.input} tokens de entrada, ${u.output} de saída, US$ ${u.costUsd.toFixed(5).replace(".", ",")}`)
