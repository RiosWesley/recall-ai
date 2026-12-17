import type { ModeFit } from './recommend'
import { privacyLine } from './steps'

interface Props {
  fit: ModeFit
  name: string
  checked: boolean
  onPick: () => void
}

/** One way of running the AI: a radio row with cost, quality, speed and privacy in a line each, and what this computer means for it. */
export function ModeChoice({ fit: { info, fit, why }, name, checked, onPick }: Props) {
  const lines = [
    ['Custo', info.cost],
    ['Qualidade', info.quality],
    ['Velocidade', info.speed],
    ['Privacidade', privacyLine(info)],
  ]
  return (
    <label className={`ob-mode ${checked ? 'is-on' : ''} is-${fit}`}>
      <input type="radio" name={name} value={info.mode} checked={checked} onChange={onPick} />
      <span className="ob-mode__ring" aria-hidden />
      <span className="ob-mode__text">
        <span className="ob-mode__head">
          <span className="ob-mode__name">{info.name}</span>
          {fit === 'recomendado' && <span className="ob-mode__badge">Recomendado</span>}
        </span>
        <span className="ob-mode__lines">
          {lines.map(([k, v]) => (
            <span key={k}>
              <b>{k}</b> {v}
            </span>
          ))}
        </span>
        {why && <span className={`ob-mode__why ${fit === 'fraco' ? 'is-warn' : ''}`}>{why}</span>}
      </span>
    </label>
  )
}
