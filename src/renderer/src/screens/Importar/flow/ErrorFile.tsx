import type { ReactNode } from 'react'
import { Glyph } from '../../Ajustes/kit/Glyph'
import './ErrorFile.css'

interface Props {
  fileName: string
  meta: string
  /** what happened, one sentence */
  title: string
  /** why, and what to do */
  children: ReactNode
  actions: ReactNode
  /** partly readable files are not failures */
  partial?: boolean
  extra?: ReactNode
}

/** One file that could not be (fully) read: what happened, then what to do. */
export function ErrorFile({ fileName, meta, title, children, actions, partial, extra }: Props) {
  return (
    <article className={`imp-err ${partial ? 'imp-err--partial' : ''}`}>
      <span className="imp-err__icon" aria-hidden>
        <Glyph name={partial ? 'file' : 'warn'} />
      </span>
      <div className="imp-err__main">
        <p className="imp-err__file">
          {fileName} <span className="rk-num">· {meta}</span>
        </p>
        <h3 className="imp-err__title">{title}</h3>
        <div className="imp-err__body">{children}</div>
        <div className="imp-err__actions">{actions}</div>
        {extra}
      </div>
    </article>
  )
}
