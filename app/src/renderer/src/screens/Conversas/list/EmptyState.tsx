import { navigate } from '../../../router/useHashRoute'
import './EmptyState.css'

/** No conversations yet: how to get an export, then Importar. */
export function EmptyState() {
  return (
    <section className="cempty">
      <h1 className="t-display">Conversas</h1>
      <p className="t-lead">Nenhuma conversa importada ainda</p>
      <ol className="cempty__steps">
        <li>No WhatsApp, abra a conversa e toque em Mais › Exportar conversa</li>
        <li>Escolha “Sem mídia” e mande o .zip para este computador</li>
      </ol>
      <button type="button" className="btn btn--primary" onClick={() => navigate('/importar')}>
        Importar uma conversa
      </button>
    </section>
  )
}
