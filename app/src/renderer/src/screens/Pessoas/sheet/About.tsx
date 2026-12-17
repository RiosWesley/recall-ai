import type { CSSProperties } from 'react'
import type { Message } from '../../../data/directory'
import { EvidenceToggle } from './EvidenceToggle'
import { sentences } from '../../../lib/sentences'
import './About.css'

/**
 * Who this person is, written from the stored facts; opens onto messages under those facts.
 * The first sentence is the lead; the rest follow as short quiet lines, so it never reads as one block.
 */
export function About({ text, messages, color }: { text: string; messages: Message[]; color: string }) {
  if (!messages.length) return null
  const [lead, ...rest] = sentences(text)
  return (
    <EvidenceToggle messages={messages} color={color}>
      <div className="about" style={{ '--about-line': color } as CSSProperties}>
        <p className="about__lead">{lead}</p>
        {rest.length > 0 && (
          <ul className="about__rest">
            {rest.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </EvidenceToggle>
  )
}
