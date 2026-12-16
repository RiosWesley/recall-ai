import type { CSSProperties } from 'react'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatDate, plural } from '../../../lib/format'
import { chatStats, type DetectedFile } from '../scenario'
import './FileCard.css'

const nf = new Intl.NumberFormat('pt-BR')

/** b. What one file turned out to be, and what importing it will change. */
export function FileCard({ file }: { file: DetectedFile }) {
  const { chat, merge } = file
  const stats = chatStats(chat.id)
  const total = merge ? merge.known + merge.newCount : stats.count
  const last = merge ? merge.newLast : stats.last
  return (
    <article className="imp-file">
      <header className="imp-file__head">
        <div>
          <p className="imp-file__name">
            {file.fileName} <span className="rk-num">· {file.sizeKb} KB</span>
          </p>
          <h3 className="imp-file__chat">{chat.name}</h3>
        </div>
        <span className={`imp-file__tag ${merge ? 'is-merge' : ''}`}>{merge ? 'Já está no Recall' : 'Conversa nova'}</span>
      </header>

      <div className="imp-file__people">
        <span className="imp-file__orbs" aria-hidden>
          {chat.memberIds.map((id) => (
            <PersonOrb key={id} personId={id} size={30} />
          ))}
        </span>
        <span className="imp-file__count">
          {plural(chat.memberIds.length, 'participante', 'participantes')}, {chat.kind === 'grupo' ? 'grupo' : 'conversa direta'}
        </span>
      </div>

      <dl className="imp-file__facts">
        <div>
          <dt>Mensagens</dt>
          <dd className="rk-num">{nf.format(total)}</dd>
        </div>
        <div>
          <dt>Período</dt>
          <dd className="rk-num">
            {formatDate(stats.first)} a {formatDate(last)}
          </dd>
        </div>
        <div>
          <dt>Formato</dt>
          <dd className="imp-file__fmt">{file.format}</dd>
        </div>
      </dl>

      {merge && (
        <div className="imp-file__merge">
          <div className="imp-file__bar" style={{ '--known': merge.known / total } as CSSProperties} aria-hidden>
            <span />
            <span />
          </div>
          <p>
            <strong className="rk-num">{plural(merge.newCount, 'mensagem nova', 'mensagens novas')}</strong>,{' '}
            <span className="rk-num">{nf.format(merge.known)}</span> já estavam aqui
          </p>
        </div>
      )}
    </article>
  )
}
