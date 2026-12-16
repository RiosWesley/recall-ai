import type { CSSProperties } from 'react'
import type { Processing } from '../model/chats'
import { navigate } from '../../../router/useHashRoute'
import './ProcessingNotice.css'

/** Honest state of a chat still being processed: messages are readable, summaries (and maybe facts) are not ready. */
export function ProcessingNotice({ processing }: { processing: Processing }) {
  return (
    <div className="pnotice" role="status">
      <span className="pnotice__meter" style={{ '--p': processing.pct / 100 } as CSSProperties} aria-hidden />
      <p>
        <strong>{processing.label}, {processing.pct}%</strong>
        <span>Resumos pendentes{processing.factsQueued ? ', leitura de fatos na fila' : ''}</span>
      </p>
      <button type="button" className="btn conv-hit" onClick={() => navigate('/processamento')}>
        Ver processamento
      </button>
    </div>
  )
}
