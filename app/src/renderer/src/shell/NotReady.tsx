import { navigate } from '../router/useHashRoute'
import './ScreenPlaceholder.css'

interface Props {
  title: string
  lead: string
  actions?: { label: string; to: string }[]
}

/** A screen whose data does not exist yet. Says so, and where to go meanwhile; never shows sample data. */
export function NotReady({ title, lead, actions = [] }: Props) {
  return (
    <section className="placeholder">
      <p className="t-label">Ainda não está pronto</p>
      <h1 className="t-display">{title}</h1>
      <p className="t-lead">{lead}</p>
      {actions.length > 0 && (
        <div className="placeholder__actions">
          {actions.map((a, i) => (
            <button key={a.to} type="button" className={`btn ${i === 0 ? 'btn--primary' : ''}`} onClick={() => navigate(a.to)}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
