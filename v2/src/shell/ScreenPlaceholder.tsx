import './ScreenPlaceholder.css'

/** Temporary body for screens Phase B has not built yet. */
export function ScreenPlaceholder({ title, lead }: { title: string; lead: string }) {
  return (
    <section className="placeholder">
      <p className="t-label">Em construção</p>
      <h1 className="t-display">{title}</h1>
      <p className="t-lead">{lead}</p>
    </section>
  )
}
