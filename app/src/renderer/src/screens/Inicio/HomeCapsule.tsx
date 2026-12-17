import type { ReactNode } from 'react'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { Icon, type IconName } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import './HomeCapsule.css'

interface Props {
  /** what this is: "Por perto", "Para revisar" */
  label: string
  /** a few quiet words beside the label: a period, a date */
  note?: string
  /** the one line that matters */
  main: string
  /** orbs or a glyph on the left */
  lead: ReactNode
  /** hash path it opens, without the leading slash */
  to: string
}

/** One small glass pill under the hero: a single thing worth knowing, and where it leads. */
export function HomeCapsule({ label, note, main, lead, to }: Props) {
  return (
    <a
      className="hcap"
      href={`#/${to}`}
      title={main}
      onClick={(e) => {
        e.preventDefault()
        navigate(`/${to}`)
      }}
    >
      <span className="hcap__lead">{lead}</span>
      <span className="hcap__text">
        <span className="hcap__label">
          {label}
          {note && <span className="hcap__note">{note}</span>}
        </span>
        <span className="hcap__main">{main}</span>
      </span>
    </a>
  )
}

/** A few people, overlapping. */
export function OrbStack({ ids }: { ids: string[] }) {
  return (
    <span className="hcap__stack">
      {ids.map((id) => (
        <PersonOrb key={id} personId={id} size={36} />
      ))}
    </span>
  )
}

/** Stands where the orbs stand when the capsule is not about people. */
export function CapsuleGlyph({ icon }: { icon: IconName }) {
  return (
    <span className="hcap__glyph">
      <Icon name={icon} size={17} />
    </span>
  )
}
