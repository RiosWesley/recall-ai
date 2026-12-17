import type { CSSProperties, ReactNode } from 'react'

/** One column under the top card: takes `span` of the twelve tracks and stacks what it is given. */
export function Cell({ span, children }: { span: number; children: ReactNode }) {
  return (
    <div className="inicio__cell" style={{ '--span': span } as CSSProperties}>
      {children}
    </div>
  )
}
