import type { RefObject } from 'react'
import { personById } from '../../../fixtures/index.ts'
import type { ChatInfo } from '../model/chats'
import { ParticipantStack } from '../ParticipantStack'
import { ConvIcon } from '../ConvIcon'
import { InChatSearch } from './InChatSearch'
import './ReaderHeader.css'

interface Props {
  info: ChatInfo
  summariesOn: boolean
  onToggleSummaries: () => void
  onReimport: () => void
  onRemove: () => void
  searchRef: RefObject<HTMLInputElement | null>
  query: string
  onQuery: (q: string) => void
  matchCount: number
  matchIndex: number
  onStep: (d: 1 | -1) => void
}

const names = (ids: string[]) => {
  const first = ids.map((id) => personById.get(id)!.name.split(' ')[0])
  return first.length > 1 ? `${first.slice(0, -1).join(', ')} e ${first.at(-1)}` : first[0]
}

/** Who is in it and what you can do with the conversation as a whole. A direct chat's name already says who. */
export function ReaderHeader({ info, summariesOn, onToggleSummaries, onReimport, onRemove, searchRef, query, onQuery, matchCount, matchIndex, onStep }: Props) {
  const { chat } = info
  return (
    <header className="rhead">
      <a className="rhead__back" href="#/conversas" aria-label="Voltar para todas as conversas" title="Todas as conversas (Esc)">
        <ConvIcon name="back" />
      </a>
      <ParticipantStack ids={info.people} size={40} max={chat.kind === 'grupo' ? 4 : 1} />
      <div className="rhead__title">
        <h1>{chat.name}</h1>
        {chat.kind === 'grupo' && <p>{names(info.people)}</p>}
      </div>
      <InChatSearch inputRef={searchRef} query={query} onQuery={onQuery} count={matchCount} index={matchIndex} onStep={onStep} />
      <div className="rhead__actions">
        <button type="button" className="btn btn--icon conv-hit" aria-pressed={summariesOn} onClick={onToggleSummaries}>
          <ConvIcon name={summariesOn ? 'stream' : 'summary'} size={18} />
          {summariesOn ? 'Mensagens' : 'Resumos'}
        </button>
        <button
          type="button"
          className="btn btn--icon conv-hit"
          onClick={onReimport}
          disabled={!!info.processing}
          title={info.processing ? 'Espere esta importação terminar' : 'Importar de novo'}
        >
          <ConvIcon name="reimport" size={18} />
          <span className="rhead__collapsible">Importar de novo</span>
        </button>
        <button type="button" className="btn btn--icon btn--danger conv-hit" onClick={onRemove} title="Remover conversa">
          <ConvIcon name="trash" size={18} />
          <span className="rhead__collapsible">Remover</span>
        </button>
      </div>
    </header>
  )
}
