import type { Chat } from '../../data/directory'
import { Orb, type OrbProps } from '../Orb/Orb'
import { PhotoFill } from '../Orb/PhotoFill'
import { tone } from '../Orb/families'

/** The photo a chat shows: the group's, or the other person's in a direct chat. */
export const chatPhoto = (chat: Chat) => chat.photo ?? (chat.kind === 'direta' ? chat.participants.find((p) => !p.isSelf && p.photo)?.photo : null) ?? null

/** A conversation rendered as glass: its photo when the WhatsApp connection saved one, else its silk. */
export function ChatOrb({ chat, ...rest }: Omit<OrbProps, 'children' | 'glow'> & { chat: Chat }) {
  return (
    <Orb glow={tone(chat.family, 2)} {...rest}>
      <PhotoFill src={chatPhoto(chat)} seed={`c${chat.id}`} family={chat.family} />
    </Orb>
  )
}
