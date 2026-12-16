import { formatRelative, plural } from '../../../lib/format'
import type { ChatInfo } from '../model/chats'
import { ParticipantStack } from '../ParticipantStack'
import { ActivityStrip } from './ActivityStrip'
import { personById } from '../../../data/directory'
import './ChatRow.css'

const names = (ids: string[]) => ids.map((id) => personById.get(id)?.name).join(', ')

/** One conversation at a glance: who, what it has been about lately, how much and how recent. */
export function ChatRow({ info, peak, axis }: { info: ChatInfo; peak: number; axis: string[] }) {
  const { chat, processing } = info
  const lately = processing ? `${processing.label}, ${processing.pct}%` : names(info.people)
  return (
    <li>
      <a className="crow" href={`#/conversas/${chat.id}`}>
        <ParticipantStack ids={info.people} size={chat.kind === 'grupo' ? 30 : 48} max={3} />
        <span className="crow__text">
          <span className="crow__name">{chat.name}</span>
          <span className={`crow__lately ${processing ? 'is-pending' : ''}`}>{lately}</span>
          {!processing && info.likelyNew && <span className="crow__import">Um export novo deve trazer mensagens</span>}
        </span>
        <ActivityStrip months={info.months} first={info.first} last={info.last} peak={peak} family={chat.family} axis={axis} />
        <span className="crow__nums">
          <strong>{chat.messageCount}</strong>
          <span className="visually-hidden">{plural(chat.messageCount, 'mensagem', 'mensagens')}, </span>
          <span>{formatRelative(info.last)}</span>
        </span>
      </a>
    </li>
  )
}
