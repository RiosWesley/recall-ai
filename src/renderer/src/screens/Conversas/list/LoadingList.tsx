import './LoadingList.css'

/** Placeholder rows with the same rhythm as real ones, so nothing jumps when data arrives. */
export function LoadingList({ rows }: { rows: number }) {
  return (
    <div className="cload" role="status" aria-live="polite">
      <span className="visually-hidden">Carregando suas conversas</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="cload__row" aria-hidden>
          <span className="cload__orb" />
          <span className="cload__lines">
            <span style={{ width: `${46 + ((i * 17) % 30)}%` }} />
            <span style={{ width: `${62 + ((i * 11) % 26)}%` }} />
          </span>
          <span className="cload__strip" />
          <span className="cload__num" />
        </div>
      ))}
    </div>
  )
}
