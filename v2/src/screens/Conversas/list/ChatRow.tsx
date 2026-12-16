import { formatRelative, plural } from '../../../lib/format'
import type { ChatInfo } from '../model/chats'
import { ParticipantStack } from '../ParticipantStack'
import { ActivityStrip } from './ActivityStrip'
import { circleFamily } from '../../../components/Orb/families'
import './ChatRow.css'

/** One conversation at a glance: who, what it has been about lately, how much and how recent. */
export function ChatRow({ info, peak }: { info: ChatInfo; peak: number }) {
  const { chat, processing, freshness } = info
  const lately = info.sessions.at(-1)?.summary
  return (
    <li>
      <a className="crow" href={`#/conversas/${chat.id}`}>
        <ParticipantStack ids={info.people} size={chat.kind === 'grupo' ? 30 : 48} max={3} />
        <span className="crow__text">
          <span className="crow__name">{chat.name}</span>
          <span className={`crow__lately ${lately ? '' : 'is-pending'}`}>{lately ?? `Indexando, ${processing?.pct ?? 0}%`}</span>
          {!processing && freshness.likelyNew && <span className="crow__import">Um export novo deve trazer mensagens</span>}
        </span>
        <ActivityStrip months={info.months} first={info.first} last={info.last} peak={peak} family={circleFamily[chat.circle]} />
        <span className="crow__nums">
          <strong>{info.messages.length}</strong>
          <span className="visually-hidden">{plural(info.messages.length, 'mensagem', 'mensagens')}, </span>
          <span>{formatRelative(info.last)}</span>
        </span>
      </a>
    </li>
  )
}
