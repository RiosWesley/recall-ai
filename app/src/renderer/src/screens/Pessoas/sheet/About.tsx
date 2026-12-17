import type { Message } from '../../../data/directory'
import { EvidenceToggle } from './EvidenceToggle'
import './FactList.css'

/** Who this person is, written from the stored facts; opens onto messages under those facts. */
export function About({ text, messages, color }: { text: string; messages: Message[]; color: string }) {
  if (!messages.length) return null
  return (
    <EvidenceToggle messages={messages} color={color}>
      <p className="fact__text">{text}</p>
    </EvidenceToggle>
  )
}
