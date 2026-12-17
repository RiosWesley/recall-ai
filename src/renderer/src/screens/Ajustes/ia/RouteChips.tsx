import type { UiEngineRoute } from '../../../../../shared/api.ts'
import { Glyph } from '../kit/Glyph'
import { WORK_LABEL } from './engineText'
import './RouteChips.css'

const PLACES = [
  { where: 'local' as const, label: 'Neste computador', glyph: 'chip' as const },
  { where: 'openrouter' as const, label: 'No OpenRouter', glyph: 'cloud' as const },
  { where: 'nuvem' as const, label: 'No Gemini', glyph: 'cloud' as const },
]

/** Which model does each kind of work, grouped by where it runs, as quiet capsules. */
export function RouteChips({ routes }: { routes: UiEngineRoute[] }) {
  return (
    <dl className="aj-routes" aria-label="Onde cada trabalho roda">
      {PLACES.map((p) => {
        const here = routes.filter((r) => r.where === p.where)
        if (!here.length) return null
        return (
          <div key={p.where} className="aj-routes__place">
            <dt>
              <Glyph name={p.glyph} size={16} />
              {p.label}
            </dt>
            <dd>
              <ul className="aj-models">
                {here.map((r) => (
                  <li key={r.work}>
                    <span>{WORK_LABEL[r.work]}</span>
                    {r.label}
                    {r.flex && <em className="aj-models__tag">Flex</em>}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
