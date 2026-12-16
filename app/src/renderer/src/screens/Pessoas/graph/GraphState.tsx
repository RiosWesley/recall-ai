import { navigate } from '../../../router/useHashRoute'
import './GraphState.css'

interface Props {
  state: 'carregando' | 'erro' | 'vazio'
  detail?: string
}

/** Loading, error and no-chats copy for the people map. */
export function GraphState({ state, detail }: Props) {
  return (
    <div className="gstate gstate--screen">
      {state === 'carregando' && (
        <div className="gstate__note" role="status">
          <p className="gstate__title">Montando o mapa de pessoas</p>
        </div>
      )}
      {state === 'erro' && (
        <div className="gstate__note gstate__note--card" role="alert">
          <p className="gstate__title">Não deu para montar o mapa de pessoas</p>
          {detail && <p>{detail}</p>}
          <div className="gstate__actions">
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Tentar de novo
            </button>
          </div>
        </div>
      )}
      {state === 'vazio' && (
        <div className="gstate__note" role="status">
          <p className="gstate__title">Ninguém por aqui ainda</p>
          <div className="gstate__actions">
            <button type="button" className="btn btn--primary" onClick={() => navigate('/importar')}>
              Importar conversa
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
