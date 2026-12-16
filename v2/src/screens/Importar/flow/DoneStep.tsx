import { useEffect, useState } from 'react'
import { personById } from '../../../fixtures/index.ts'
import { DoneCast } from './DoneCast'
import { navigate } from '../../../router/useHashRoute'
import { firstName, formatDate, plural } from '../../../lib/format'
import { chatStats, detected, focus, newcomers } from '../scenario'
import { eta, focusEtaMinutes } from '../../Processamento/queue'
import './DoneStep.css'

/**
 * f. The delight moment: the people of the conversation pour out of the middle
 * and settle on an arc (one spring, under 600ms). Any key or click finishes it
 * at once, and the onward actions work from the first frame.
 */
export function DoneStep() {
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
      <DoneCast />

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
