import type { ModeInfo } from '../engineText'

interface Props {
  info: ModeInfo
  checked: boolean
  name: string
  disabled?: boolean
  onPick: () => void
}

/** One way of working: a radio row with one line and three values; the measured detail on demand. */
export function ModeOption({ info, checked, name, disabled, onPick }: Props) {
  const s = info.short
  return (
    <div className={`aj-mode ${checked ? 'is-on' : ''}`}>
      <label className="aj-mode__pick">
        <input type="radio" name={name} value={info.mode} checked={checked} disabled={disabled} onChange={onPick} />
        <span className="aj-mode__ring" aria-hidden />
        <span className="aj-mode__text">
          <span className="aj-mode__name">
            {info.name}
            {info.recommended && <em className="aj-mode__tag">Recomendado</em>}
          </span>
          <span className="aj-mode__line">{info.line}</span>
          <span className="aj-mode__facts">
            <span>
              Qualidade <b>{s.quality}</b>
            </span>
            <span>
              Velocidade <b>{s.speed}</b>
            </span>
            <b>{s.cost}</b>
            {s.weak && <span className="aj-mode__weak">{s.weak}</span>}
          </span>
        </span>
      </label>
      <details className="aj-mode__more">
        <summary>Ver detalhes</summary>
        <ul>
          <li>{info.quality}</li>
          <li>{info.speed}</li>
          <li>{info.cost}</li>
          {info.needs.downloadText && <li>Baixa {info.needs.downloadText}</li>}
          <li>Mídia: {info.needs.media}</li>
        </ul>
      </details>
    </div>
  )
}
