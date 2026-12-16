import { useCallback, useState } from 'react'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { chatInfoById, chatInfos } from './model/chats'
import { ConversasList } from './list/ConversasList'
import { ChatReader } from './reader/ChatReader'
import './ConversasScreen.css'

/**
 * Routes: #/conversas (list), #/conversas/<chatId> (reader),
 * #/conversas/<chatId>?m=<messageId> (reader centred on that message; ChatReader reads ?m itself).
 * Mock-only states for review: ?estado=vazio | carregando on the list,
 * ?resumos=1 and ?remover=1 on the reader.
 */
export function ConversasScreen() {
  const route = useHashRoute()
  const [removed, setRemoved] = useState<string[]>([])
  const [notice, setNotice] = useState<string>()

  const chatId = route.segments[1]
  const info = chatId && !removed.includes(chatId) ? chatInfoById.get(chatId) : undefined

  const remove = useCallback((id: string) => {
    setRemoved((r) => [...r, id])
    setNotice(`${chatInfoById.get(id)?.chat.name} foi removida do Recall`)
    navigate('/conversas')
  }, [])

  if (info) {
    return (
      <ChatReader
        key={info.chat.id}
        info={info}
        startCollapsed={route.params.get('resumos') === '1'}
        startRemoving={route.params.get('remover') === '1'}
        onRemove={remove}
      />
    )
  }

  const estado = route.params.get('estado')
  return (
    <ConversasList
      infos={estado === 'vazio' ? [] : chatInfos.filter((c) => !removed.includes(c.chat.id))}
      loading={estado === 'carregando'}
      notice={chatId ? 'Essa conversa não está mais no Recall' : notice}
    />
  )
}
