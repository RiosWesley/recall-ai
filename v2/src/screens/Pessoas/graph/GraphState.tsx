import { data, USER_ID } from '../../../fixtures/index.ts'
import { navigate } from '../../../router/useHashRoute'
import { graphBounds as b, layout } from './layout'
import './GraphState.css'

const viewBox = `${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`
// ripple out from you: each skeleton orb fades in by its distance from the centre
const spots = data.people.map((p) => {
  const n = layout.get(p.id)!
  return { id: p.id, ...n, delay: Math.round(Math.hypot(n.x, n.y) * 0.6), user: p.id === USER_ID }
})

/** Flat placeholder map at the real positions, so the graph lands where the eye already is. */
function Skeleton({ still }: { still?: boolean }) {
  return (
    <svg className={`gstate__map ${still ? 'is-still' : ''}`} viewBox={viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden>
      {spots.map((s) => (
        <g key={s.id} style={{ animationDelay: `${s.delay}ms` }}>
          <circle cx={s.x} cy={s.y} r={s.r} />
          {!s.user && <rect x={s.x - 34} y={s.y + s.r + 8} width={68} height={8} rx={4} />}
        </g>
      ))}
    </svg>
  )
}

/** Loading and error copy for the people map. Reached with #/pessoas?estado=carregando|erro. */
export function GraphState({ state }: { state: 'carregando' | 'erro' }) {
  if (state === 'carregando') {
    return (
      <div className="gstate">
        <Skeleton />
        <div className="gstate__note" role="status">
          <p className="gstate__title">Montando o mapa de pessoas</p>
          <p>Lendo {data.chats.length} conversas</p>
        </div>
      </div>
    )
  }
  return (
    <div className="gstate">
      <Skeleton still />
      <div className="gstate__note gstate__note--card" role="alert">
        <p className="gstate__title">Não deu para montar o mapa de pessoas</p>
        <p>O índice das conversas não abriu. Nenhuma mensagem foi perdida.</p>
        <div className="gstate__actions">
          <button type="button" className="btn btn--primary" onClick={() => navigate('/pessoas')}>
            Tentar de novo
          </button>
          <button type="button" className="btn" onClick={() => navigate('/processamento')}>
            Abrir Processamento
          </button>
        </div>
      </div>
    </div>
  )
}
