import { useState, type CSSProperties } from 'react'
import { formatDate, plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { UnreadLines } from './UnreadLines'
import type { Item } from './model'
import './FileCard.css'

const nf = new Intl.NumberFormat('pt-BR')

const FORMAT: Record<string, string> = { android: 'Android', iphone: 'iPhone' }
const formatText = (f: string) => {
  const [platform, order, clock] = f.split('/')
  return `${FORMAT[platform] ?? f}${order ? `, datas ${order === 'dmy' ? 'dia/mês' : 'mês/dia'}` : ''}${clock ? `, ${clock === '12h' ? 'relógio de 12 h' : 'relógio de 24 h'}` : ''}`
}

/** What one file turned out to be, and what importing it will change. */
export function FileCard({ item, onTarget }: { item: Item; onTarget: (t: Item['target']) => void }) {
  const [linesOpen, setLinesOpen] = useState(false)
  const p = item.preview
  if (item.error || !p) {
    return (
      <article className="imp-file">
        <header className="imp-file__head">
          <div>
            <p className="imp-file__name">{item.name}</p>
            <h3 className="imp-file__chat">{item.error ? 'Não deu para ler este arquivo' : 'Lendo…'}</h3>
          </div>
        </header>
        {item.error && <p className="imp-file__error">{item.error}</p>}
      </article>
    )
  }
  if (!p.messageCount) {
    return (
      <article className="imp-file">
        <p className="imp-file__name">{item.name}</p>
        <h3 className="imp-file__chat">Nenhuma mensagem do WhatsApp neste arquivo</h3>
        <p className="imp-file__error">Confira se é o arquivo que o WhatsApp gerou em “Exportar conversa”. Ele começa com data e hora em cada linha.</p>
      </article>
    )
  }
  const merge = item.target === 'new' ? undefined : p.matches.find((m) => m.chatId === item.target)
  return (
    <article className="imp-file">
      <header className="imp-file__head">
        <div>
          <p className="imp-file__name">{p.fileName}</p>
          <h3 className="imp-file__chat">{merge ? merge.name : p.chatName}</h3>
        </div>
        <span className={`imp-file__tag ${merge ? 'is-merge' : ''}`}>{merge ? 'Já está no Recall' : 'Conversa nova'}</span>
      </header>

      <dl className="imp-file__facts">
        <div>
          <dt>Mensagens</dt>
          <dd className="rk-num">{nf.format(p.messageCount)}</dd>
        </div>
        <div>
          <dt>Período</dt>
          <dd className="rk-num">
            {p.firstAt && formatDate(p.firstAt.slice(0, 10))} a {p.lastAt && formatDate(p.lastAt.slice(0, 10))}
          </dd>
        </div>
        <div>
          <dt>Participantes</dt>
          <dd className="rk-num">{p.participants.length}</dd>
        </div>
        <div>
          <dt>Formato</dt>
          <dd className="imp-file__fmt">{formatText(p.format)}</dd>
        </div>
      </dl>

      {p.matches.length > 0 && (
        <label className="imp-file__target">
          <span>Guardar como</span>
          <select className="rk-input" value={String(item.target)} onChange={(e) => onTarget(e.target.value === 'new' ? 'new' : Number(e.target.value))}>
            <option value="new">Conversa nova: {p.chatName}</option>
            {p.matches.map((m) => (
              <option key={m.chatId} value={m.chatId}>
                Juntar com {m.name} ({nf.format(m.overlap)} mensagens iguais)
              </option>
            ))}
          </select>
        </label>
      )}

      {merge && (
        <div className="imp-file__merge">
          <div className="imp-file__bar" style={{ '--known': merge.overlap / p.messageCount } as CSSProperties} aria-hidden>
            <span />
            <span />
          </div>
          <p>
            <strong className="rk-num">{plural(p.messageCount - merge.overlap, 'mensagem nova', 'mensagens novas')}</strong>,{' '}
            <span className="rk-num">{nf.format(merge.overlap)}</span> já estavam aqui. Nada do que já está guardado é apagado.
          </p>
        </div>
      )}

      {p.seenFile && <p className="imp-file__note">Este mesmo arquivo já foi importado antes; importar de novo não duplica nada.</p>}
      {p.mediaFiles > 0 && <p className="imp-file__note rk-num">{plural(p.mediaFiles, 'arquivo de mídia veio', 'arquivos de mídia vieram')} no .zip; por enquanto só o texto é guardado.</p>}

      {p.unparsed.length > 0 && (
        <div className="imp-file__unread">
          <button type="button" className="rk-link" aria-expanded={linesOpen} onClick={() => setLinesOpen((o) => !o)}>
            <Glyph name="warn" size={14} /> {plural(p.unparsed.length, 'linha não entendida', 'linhas não entendidas')}
          </button>
          <UnreadLines open={linesOpen} lines={p.unparsed.map((l) => ({ n: l.line, text: l.text }))} />
        </div>
      )}
    </article>
  )
}
