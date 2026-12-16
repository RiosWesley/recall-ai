import type { Message } from '../../../fixtures/index.ts'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { SheetSection } from './SheetSection'

/** For people with few facts: their own latest words carry the sheet instead. */
export function RecentMessages({ messages }: { messages: Message[] }) {
  return (
    <SheetSection title="Últimas mensagens">
      <div style={{ display: 'grid', gap: 'var(--sp-2)' }}>
        {messages.map((m) => (
          <MessageExcerpt key={m.id} message={m} />
        ))}
      </div>
    </SheetSection>
  )
}
