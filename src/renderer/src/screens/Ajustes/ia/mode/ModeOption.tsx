import type { ModeInfo } from '../engineText'

interface Props {
  info: ModeInfo
  checked: boolean
  name: string
  disabled?: boolean
  onPick: () => void
}

/** One way of working: a radio row with its trade-off and the measured quality, speed and cost. */
export function ModeOption({ info, checked, name, disabled, onPick }: Props) {
  const facts = [
    ['Qualidade', info.quality],
    ['Velocidade', info.speed],
    ['Custo', info.cost],
  ]
  return (
    <label className={`aj-mode ${checked ? 'is-on' : ''}`}>
      <input type="radio" name={name} value={info.mode} checked={checked} disabled={disabled} onChange={onPick} />
      <span className="aj-mode__ring" aria-hidden />
      <span className="aj-mode__text">
        <span className="aj-mode__name">
          {info.name}
          {info.recommended && <em className="aj-mode__tag">Recomendado</em>}
        </span>
        <span className="aj-mode__line">{info.line}</span>
        <span className="aj-mode__facts">
          {facts.map(([k, v]) => (
            <span key={k}>
              <b>{k}</b> {v}
            </span>
          ))}
        </span>
      </span>
    </label>
  )
}
