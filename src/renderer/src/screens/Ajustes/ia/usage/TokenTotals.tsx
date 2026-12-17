import type { UsageLine } from '../../../../../../shared/api.ts'
import { int, known } from './format'

export function TokenTotals({ total }: { total: UsageLine }) {
  const items = [
    ['Tokens de entrada', total.input],
    ['Tokens de saída', total.output],
  ] as const
  return (
    <dl className="aj-usage__tokens rk-num">
      {items.map(([label, n]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{known(int(n), total.unmeasured, total.calls)}</dd>
        </div>
      ))}
    </dl>
  )
}
