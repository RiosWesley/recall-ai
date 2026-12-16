import { useEffect, useState } from 'react'
import { navigate } from '../../../router/useHashRoute'
import { circleFamily } from '../../../components/Orb/families'
import { plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import { chatStats, detected, focus } from '../scenario'
import { goStep } from '../steps'
import { StepActions, StepHead } from './StepHead'
import { eta, focusEtaMinutes } from '../../Processamento/queue'
import './SavingStep.css'

const STORE_MS = 2400

/** mock clock: storing the messages takes a couple of seconds on a real machine too */
function useStoring() {
  const [t, setT] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const id = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / STORE_MS)
      setT(p)
      if (p >= 1) window.clearInterval(id)
    }, 60)
    return () => window.clearInterval(id)
  }, [])
  return t
}

type PhaseState = 'feito' | 'agora' | 'depois'

/** e. Stored and searchable first; the slow enrichment is handed to the queue. */
export function SavingStep() {
  const t = useStoring()
  const total = chatStats(focus.id).count
  const merge = detected.find((f) => f.merge)
  const stored = Math.round(Math.min(1, t / 0.75) * total)
  const merged = t >= 0.9
  const done = t >= 1

  const phases: { title: string; body?: string; state: PhaseState }[] = [
    { title: `${plural(detected.length, 'arquivo lido', 'arquivos lidos')}`, state: 'feito' },
    {
      title: stored < total ? `Guardando mensagens de ${focus.name}` : `${total} mensagens de ${focus.name} guardadas`,
      state: stored < total ? 'agora' : 'feito',
    },
    ...(merge
      ? [
          {
            title: `${plural(merge.merge!.newCount, 'mensagem nova', 'mensagens novas')} em ${merge.chat.name}`,
            body: merged ? `Juntadas às ${merge.merge!.known} já guardadas` : 'Comparando com o que já está guardado',
            state: (merged ? 'feito' : stored < total ? 'depois' : 'agora') as PhaseState,
          },
        ]
      : []),
    {
      title: 'Significado, resumos, pessoas e eventos',
      body: done ? `Na fila, ${eta(focusEtaMinutes())}` : undefined,
      state: done ? 'agora' : 'depois',
    },
  ]

  return (
    <div>
      <StepHead title={done ? 'Guardado, já dá para buscar' : 'Guardando no seu computador'} />

      <div className="imp-saving">
        <div className="imp-saving__orb">
          <LiquidOrb size={220} level={stored / total} family={circleFamily[focus.circle]} running={!done} />
          <p className="imp-saving__count rk-num" aria-live="polite">
            <strong>{stored}</strong> de {total}
          </p>
        </div>
        <ol className="imp-phases">
          {phases.map((p) => (
            <li key={p.title} className={`imp-phase is-${p.state}`}>
              <span className="imp-phase__mark" aria-hidden>
                {p.state === 'feito' && <Glyph name="check" size={12} />}
              </span>
              <span>
                <strong>{p.title}</strong>
                {p.body && <span className="imp-phase__body rk-num">{p.body}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <StepActions>
        <button type="button" className="btn btn--primary" disabled={!done} onClick={() => goStep('concluido')}>
          Ver o que foi importado
        </button>
        <button type="button" className="btn" onClick={() => navigate('/processamento')}>
          Ver em Processamento
        </button>
      </StepActions>
    </div>
  )
}
