import { chatName } from '../../data/directory'
import type { UiPerson } from '../../../../shared/api.ts'

/** "Família Duarte", "Família Duarte e Corrida", "Família Duarte e mais 3" */
export function chatsOf(p: Pick<UiPerson, 'chatIds'>): string {
  const names = p.chatIds.map(chatName)
  if (names.length <= 2) return names.join(' e ')
  return `${names[0]} e mais ${names.length - 1}`
}

/** A pending join in a few words: "Ana pode ser Ana Souza", or, for one name, where it shows up. */
export function SuggestionText({ a, b, more = 0 }: { a: UiPerson; b: UiPerson; more?: number }) {
  return (
    <span>
      {a.name === b.name ? (
        <>
          <strong>{a.name}</strong> em {chatsOf(a)} e em {chatsOf(b)}
        </>
      ) : (
        <>
          <strong>{b.name}</strong> pode ser {a.name}
        </>
      )}
      {more > 0 && `, e mais ${more} para revisar`}
    </span>
  )
}
