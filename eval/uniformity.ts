// How uniform the stored facts and bios are: the share meeting the rules of docs/fatos-e-bios.md that
// code can check. Free (no engine). Prints counts only, never the texts.
//   node eval/uniformity.ts --data <dir> [--out report.json]
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from '../src/core/db/open.ts'
import { bioBreaks, factBreaks, tally, type Tally } from '../src/core/indexing/standard/check.ts'

const rest = process.argv.slice(2)
const arg = (name: string) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined)
const data = arg('data') ?? (console.error('missing --data'), process.exit(1))
const db = openDb(join(data, 'recall.db'))

// the newest version present, so an older data folder can be measured as a baseline
const version = db.prepare('SELECT max(version) FROM facts').pluck().get() as number
const facts = db
  .prepare(`SELECT f.text, coalesce(f.category, 'outro') category, coalesce(p.display_name, f.subject) subject FROM facts f LEFT JOIN participants p ON p.id = f.participant_id WHERE f.version = ?`)
  .all(version) as { text: string; category: string; subject: string | null }[]
const nameOf = db.prepare('SELECT name FROM participant_person WHERE person_key = ? LIMIT 1').pluck()
const bios = (db.prepare("SELECT entity, text FROM profiles WHERE text != ''").all() as { entity: string; text: string }[]).map((b) => ({
  text: b.text,
  name: b.entity.startsWith('n:') ? b.entity.slice(2) : ((nameOf.get(b.entity) as string | undefined) ?? null),
}))

const factTally = tally(facts.map((f) => factBreaks(f, f.subject)))
const bioTally = tally(bios.map((b) => bioBreaks(b.text, b.name)))
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(0)}%` : '-')
const show = (label: string, t: Tally<string>) =>
  console.log(`${label.padEnd(6)} ${String(t.total).padStart(5)}  no padrão ${pct(t.passing, t.total).padStart(4)}   fora por regra: ${Object.entries(t.breaks).map(([r, n]) => `${r} ${pct(n as number, t.total)}`).join('  ') || 'nenhuma'}`)
console.log(`versão da extração: ${version}`)
show('fatos', factTally)
show('bios', bioTally)
if (arg('out')) writeFileSync(arg('out')!, JSON.stringify({ version, facts: factTally, bios: bioTally }, null, 1))
db.close()
