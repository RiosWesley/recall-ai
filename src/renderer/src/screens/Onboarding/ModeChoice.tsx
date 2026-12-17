import type { ModeFit } from './recommend'
import { costShort, summaryOf } from './modeSummary'
import { privacyLine } from './steps'

interface Props {
  fit: ModeFit
  name: string
  checked: boolean
  onPick: () => void
}

/** One way of running the AI: name, one line, compact values, and the measured detail folded away. */
export function ModeChoice({ fit: { info, fit, why }, name, checked, onPick }: Props) {
  const s = summaryOf(info.mode)
  const values = [`Qualidade ${s.quality}`, `Velocidade ${s.speed}`, costShort(info.mode), s.privacy]
  return (
    <div className={`ob-mode ${checked ? 'is-on' : ''}`}>
      <label className="ob-mode__pick">
        <input type="radio" name={name} value={info.mode} checked={checked} onChange={onPick} />
        <span className="ob-mode__ring" aria-hidden />
        <span className="ob-mode__text">
          <span className="ob-mode__head">
            <span className="ob-mode__name">{info.name}</span>
            {fit === 'recomendado' && <span className="ob-mode__badge">Recomendado</span>}
            {s.weak && <span className="ob-mode__flag">{s.weak}</span>}
            {why && <span className={`ob-mode__flag ${fit === 'fraco' ? 'is-warn' : ''}`}>{why}</span>}
          </span>
          <span className="ob-mode__line">{s.line}</span>
          <span className="ob-mode__values">{values.join(' · ')}</span>
        </span>
      </label>
      <details className="ob-mode__more">
        <summary>Ver detalhes</summary>
        <dl>
          <dt>Qualidade</dt>
          <dd>{info.quality}</dd>
          <dt>Velocidade</dt>
          <dd>{info.speed}</dd>
          <dt>Custo</dt>
          <dd>{info.cost}</dd>
          <dt>Privacidade</dt>
          <dd>{privacyLine(info)}</dd>
        </dl>
      </details>
    </div>
  )
}
