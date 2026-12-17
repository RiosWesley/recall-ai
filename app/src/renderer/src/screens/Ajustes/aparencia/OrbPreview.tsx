import { people, useDirectory } from '../../../data/directory'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import './OrbPreview.css'

/** The orbs of the people you hear from most: what the "inside the orbs" setting changes. */
export function OrbPreview() {
  useDirectory()
  const shown = people.filter((p) => !p.isUser).slice(0, 4)
  if (!shown.length) return null
  return (
    <span className="aj-orbs" aria-hidden>
      {shown.map((p) => (
        <PersonOrb key={p.id} personId={p.id} size={72} />
      ))}
    </span>
  )
}
