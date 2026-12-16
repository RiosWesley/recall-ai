import { useMemo } from 'react'
import { useHashRoute } from '../../router/useHashRoute'
import { chatById, chats, today, useDirectory } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { chatInfo, type ChatInfo } from './model/chats'
import { ConversasList } from './list/ConversasList'
import { ReaderLoader } from './reader/ReaderLoader'
import './ConversasScreen.css'

/**
 * Routes: #/conversas (list), #/conversas/<chatId> (reader),
 * #/conversas/<chatId>?m=<messageId> (reader centred on that message; ChatReader reads ?m itself).
 */
export function ConversasScreen() {
  const route = useHashRoute()
  const version = useDirectory()
  const jobs = useIpc('jobs:list', [], ['jobs:changed', 'data:changed'])
  const infos = useMemo(
    () => chats.map((c) => chatInfo(c, jobs.data ?? [], today)).filter((i): i is ChatInfo => !!i),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, jobs.data],
  )

  const chatId = route.segments[1]
  const chat = chatId ? chatById.get(chatId) : undefined
  const info = chat && infos.find((i) => i.chat.id === chat.id)
  if (info) return <ReaderLoader key={info.chat.id} info={info} />

  return <ConversasList infos={infos} loading={false} notice={chatId ? 'Essa conversa não está no Recall' : undefined} />
}
