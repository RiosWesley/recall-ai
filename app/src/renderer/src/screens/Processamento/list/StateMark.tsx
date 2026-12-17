import type { CSSProperties } from 'react'
import { Glyph } from '../../Ajustes/kit/Glyph'
import type { Status } from '../queue'
import './StateMark.css'

const words: Record<Status, string> = {
  pronto: 'Pronto',
  rodando: 'Em andamento',
  pausado: 'Pausado',
  fila: 'Na fila',
  falhou: 'Falhou',
  esperando: 'Sem chave',
}

/** Flat state glyph for one cell of the queue. Ready is a quiet tick, with what it made when that counts; exceptions carry words. */
export function StateMark({ status, progress = 0, text }: { status: Status; progress?: number; text?: string }) {
  return (
    <span className={`prc-mark is-${status}`}>
      <span className="prc-mark__glyph" style={{ '--p': `${progress * 360}deg` } as CSSProperties} aria-hidden>
        {status === 'pronto' && <Glyph name="check" size={14} />}
        {status === 'falhou' && <Glyph name="warn" size={14} />}
        {status === 'pausado' && <Glyph name="pause" size={12} />}
      </span>
      {status === 'pronto' && !text ? <span className="visually-hidden">{words.pronto}</span> : <span className="prc-mark__text rk-num">{text ?? words[status]}</span>}
    </span>
  )
}
