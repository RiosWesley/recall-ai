import type { UiPerson } from '../../../../../shared/api.ts'
import { SheetSection } from '../sheet/SheetSection'
import type { Actions } from '../actions'
import { NamePicker } from './NamePicker'
import { chatsOf } from '../names'
import './PersonMentions.css'

interface Props {
  /** the mentioned name ('n:<key>') whose sheet is open */
  mentioned: UiPerson
  people: Map<string, UiPerson>
  actions: Actions
}

/** On the sheet of a name only talked about: say it is someone from your chats. */
export function MentionedOwner({ mentioned, people, actions }: Props) {
  const options = [...people.values()].filter((p) => !p.isSelf).map((p) => ({ id: p.id, label: `${p.name} (${chatsOf(p)})` }))
  return (
    <SheetSection title="É alguém das suas conversas?">
      <p className="mowner__lede">Se {mentioned.name} é uma das pessoas com quem você conversa, ligue aqui: os fatos passam para ela. Dá para desfazer.</p>
      <NamePicker
        openLabel={`Ligar ${mentioned.name} a uma pessoa`}
        label={`Pessoa que é ${mentioned.name}`}
        submitLabel="Ligar"
        options={options}
        onPick={(id) => {
          const person = people.get(id)
          if (person) actions.linkName(mentioned, person)
        }}
      />
    </SheetSection>
  )
}
