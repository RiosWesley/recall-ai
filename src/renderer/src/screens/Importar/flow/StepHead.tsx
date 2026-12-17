import type { ReactNode } from 'react'
import './StepHead.css'

/** Heading of one import step: what is happening, in one line. */
export function StepHead({ title }: { title: string }) {
  return <h2 className="imp-head">{title}</h2>
}

/** Footer bar of a step, pinned to the bottom of the stage so the main action (first) is always in view. */
export function StepActions({ children }: { children: ReactNode }) {
  return <div className="imp-actions">{children}</div>
}
