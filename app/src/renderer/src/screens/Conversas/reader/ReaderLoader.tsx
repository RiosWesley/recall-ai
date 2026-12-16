import { useMemo } from 'react'
import { useIpc } from '../../../data/useIpc'
import { readerInfo, type ChatInfo } from '../model/chats'
import { ChatReader } from './ChatReader'

/** Fetches one chat's messages and what was derived from them, then hands the reader a complete view. */
export function ReaderLoader({ info }: { info: ChatInfo }) {
  const id = info.chat.id
  // ponytail: the whole chat crosses IPC at once; page by month if a chat in the hundreds of thousands feels slow
  const messages = useIpc('chats:messages', [id], ['data:changed'])
  const derived = useIpc('chats:derived', [id], ['jobs:changed'])
  const full = useMemo(() => messages.data && readerInfo(info, messages.data, derived.data), [info, messages.data, derived.data])

  if (messages.error) return <p className="reader__state" role="alert">Não deu para abrir a conversa: {messages.error}</p>
  if (!full) return <p className="reader__state" role="status">Abrindo {info.chat.name}…</p>
  return <ChatReader info={full} />
}
