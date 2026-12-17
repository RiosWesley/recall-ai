import { chatById } from '../../../data/directory'

/** "na conversa com Thiago", "no grupo Família Duarte": where a name was said, without guessing anyone's gender. */
export function mentionPlace(chatId: string): string {
  const chat = chatById.get(chatId)
  if (!chat) return 'numa conversa'
  return chat.kind === 'grupo' ? `no grupo ${chat.name}` : `na conversa com ${chat.name}`
}
