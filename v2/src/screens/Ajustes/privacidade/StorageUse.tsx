import type { CSSProperties } from 'react'
import { data } from '../../../fixtures/index.ts'
import './StorageUse.css'

const mb = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB` : `${n} MB`)

/** Size on disk by kind, as one flat bar and a legend. Grey steps; no colour outside orbs. */
export function StorageUse() {
  const parts = [
    { label: 'Mensagens e busca por palavras', size: 24 },
    { label: 'Busca por significado', size: data.settings.privacy.indexSizeMb },
    { label: 'Resumos, fatos e eventos', size: 6 },
    { label: 'Modelos de IA', size: 5200 },
  ]
  const total = parts.reduce((s, p) => s + p.size, 0)
  return (
    <div className="aj-store">
      <p className="aj-store__total rk-num">
        {mb(total)} <span>no disco, {data.settings.hardware.diskFreeGb} GB livres</span>
      </p>
      <div className="aj-store__bar" aria-hidden>
        {parts.map((p, i) => (
          <span key={p.label} style={{ '--w': Math.max(p.size / total, 0.012), '--i': i } as CSSProperties} />
        ))}
      </div>
      <dl className="aj-store__legend">
        {parts.map((p, i) => (
          <div key={p.label} style={{ '--i': i } as CSSProperties}>
            <dt>{p.label}</dt>
            <dd className="rk-num">{mb(p.size)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
