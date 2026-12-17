import type { EngineStatus } from '../../../../../shared/api.ts'
import './ModelChips.css'

/** Which model does each job, as quiet capsules. */
export function ModelChips({ models }: { models: EngineStatus['models'] }) {
  const list = [
    ['Respostas', models.answer],
    ['Fatos', models.extract],
    ['Resumos', models.enrich],
    ['Busca', models.embed],
  ]
  return (
    <ul className="aj-models" aria-label="Modelos">
      {list.map(([job, model]) => (
        <li key={job}>
          <span>{job}</span>
          {model}
        </li>
      ))}
    </ul>
  )
}
