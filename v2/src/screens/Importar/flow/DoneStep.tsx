import { useEffect, useState, type CSSProperties } from 'react'
import { data, personById, USER_ID } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { navigate } from '../../../router/useHashRoute'
import { firstName, formatDate, plural } from '../../../lib/format'
import { chatStats, detected, focus, newcomers } from '../scenario'
import { eta, focusEtaMinutes } from '../../Processamento/queue'
import './DoneStep.css'

const SPACING = 104

/** sender sizes follow how much each person wrote here, like the graph */
function useCast() {
  const counts = new Map<string, number>()
  for (const m of data.messages) if (m.chatId === focus.id) counts.set(m.senderId, (counts.get(m.senderId) ?? 0) + 1)
  const max = Math.max(...counts.values())
  // the user sits in the middle; others alternate outward by volume
  const others = focus.memberIds.filter((id) => id !== USER_ID).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
  const row: string[] = [USER_ID]
  others.forEach((id, i) => (i % 2 ? row.push(id) : row.unshift(id)))
  const mid = (row.length - 1) / 2
  return row.map((id, i) => ({
    id,
    size: Math.round(44 + 40 * Math.sqrt((counts.get(id) ?? 0) / max)),
    // a shallow arc: the middle sits lowest
    lift: Math.round(((i - mid) / mid) ** 2 * -28),
    from: Math.round((mid - i) * SPACING),
    delay: Math.abs(i - mid) * 30,
  }))
}

/**
 * f. The delight moment: the people of the conversation pour out of the middle
 * and settle on an arc (one spring, under 600ms). Any key or click finishes it
 * at once, and the onward actions work from the first frame.
 */
export function DoneStep() {
  const cast = useCast()
  const [skipped, setSkipped] = useState(false)
  const stats = chatStats(focus.id)
  const merge = detected.find((f) => f.merge)

  useEffect(() => {
    const skip = () => setSkipped(true)
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [])

  return (
    <div className={`imp-done ${skipped ? 'is-skipped' : ''}`}>
      <ul className="imp-done__cast" aria-label={`Pessoas de ${focus.name}`}>
        {cast.map((c) => {
          const p = personById.get(c.id)!
          return (
            <li
              key={c.id}
              className="imp-done__who"
              style={{ '--lift': `${c.lift}px`, '--from': `${c.from}px`, '--delay': `${c.delay}ms` } as CSSProperties}
            >
              <PersonOrb personId={c.id} size={c.size} lens={c.size >= 80} />
              <span className="imp-done__name">{c.id === USER_ID ? 'Você' : firstName(p.name)}</span>
            </li>
          )
        })}
      </ul>

      <div className="imp-done__text">
        <h2 className="imp-done__title">{focus.name} já está aqui</h2>
        <dl className="imp-done__stats">
          <div>
            <dt>Mensagens</dt>
            <dd className="rk-num">{stats.count}</dd>
          </div>
          <div>
            <dt>Pessoas</dt>
            <dd className="rk-num">
              {focus.memberIds.length - 1} <span>{plural(newcomers.length, 'nova', 'novas')}: {newcomers.map((id) => firstName(personById.get(id)!.name)).join(' e ')}</span>
            </dd>
          </div>
          <div>
            <dt>Período</dt>
            <dd className="rk-num">
              {formatDate(stats.first)} a {formatDate(stats.last)}
            </dd>
          </div>
        </dl>
        {merge && (
          <p className="imp-done__merge rk-num">
            E {plural(merge.merge!.newCount, 'mensagem nova', 'mensagens novas')} em {merge.chat.name}, até {formatDate(merge.merge!.newLast)}
          </p>
        )}

        <div className="imp-done__actions">
          <button type="button" className="btn btn--primary" onClick={() => navigate(`/conversas/${focus.id}`)}>
            Abrir a conversa
          </button>
          <button type="button" className="btn" onClick={() => navigate('/pessoas')}>
            Ver as pessoas
          </button>
          <button type="button" className="btn" onClick={() => navigate(`/perguntar?q=${encodeURIComponent('Qual o código de desconto da pousada em Tiradentes?')}`)}>
            Perguntar o código da pousada
          </button>
        </div>
        <p className="imp-done__queue">
          Resumos e fatos prontos em {eta(focusEtaMinutes())}{' · '}
          <a
            className="rk-link rk-link--inline"
            href="#/processamento"
            onClick={(e) => {
              e.preventDefault()
              navigate('/processamento')
            }}
          >
            Acompanhar
          </a>
        </p>
      </div>
    </div>
  )
}
