// Installs and inspects the local engine from the command line, with the same code Ajustes uses.
//   node eval/local.ts status
//   node eval/local.ts runtime <cuda|vulkan|cpu>
//   node eval/local.ts model <id>            (ids in src/core/ai/local/catalog.ts)
//   node eval/local.ts remove <id>
import { installModel, installRuntime, localStatus, removeModel, suggestedBackend } from '../src/core/ai/local/install.ts'
import { freeBytes } from '../src/core/ai/local/download.ts'
import { localRoot } from '../src/core/ai/local/paths.ts'
import type { Backend } from '../src/core/ai/local/catalog.ts'

const [command, name] = process.argv.slice(2)
let shown = ''
const progress = ({ label, done, total }: { label: string; done: number; total: number }) => {
  const line = `${label}: ${(done / 1e6).toFixed(0)}/${(total / 1e6).toFixed(0)} MB`
  const pct = Math.floor((100 * done) / total / 10)
  if (`${label}${pct}` !== shown) ((shown = `${label}${pct}`), console.log(line))
}

if (command === 'status') console.log(JSON.stringify({ root: localRoot(), freeGB: +(freeBytes(localRoot()) / 1e9).toFixed(1), suggested: suggestedBackend(), ...localStatus() }, null, 1))
else if (command === 'runtime') console.log(await installRuntime((name as Backend) ?? suggestedBackend(), progress))
else if (command === 'model') console.log(await installModel(name, progress))
else if (command === 'remove') removeModel(name)
else console.error('use: status | runtime <backend> | model <id> | remove <id>')
