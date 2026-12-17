import type { UiImportRun } from '../../../../shared/api.ts'
import { chats, today } from '../../data/directory'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { HomeSection } from './HomeSection'
import { countOf } from './format'
import { since } from './model'
import './ChatList.css'

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** how many conversations fit before "Ver todas" takes over */
const SHOWN = 4

/** The conversations kept, latest first, and when the last export came in. */
export function ChatList({ lastImport }: { lastImport?: UiImportRun }) {
  const latest = [...chats].sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? '')).slice(0, SHOWN)
  // imported_at is stored as UTC without a zone
  const at = lastImport && new Date(`${lastImport.importedAt.replace(' ', 'T')}Z`)
  return (
    <HomeSection title="Conversas" note={chats.length > SHOWN ? `${SHOWN} de ${chats.length}` : undefined} link={{ href: '#/conversas', label: 'Ver todas' }}>
      <ul className="hrows">
        {latest.map((c) => {
          const others = c.participants.filter((p) => !p.isSelf).length
          return (
            <li key={c.id}>
              <a className="hrow chatrow" href={`#/conversas/${c.id}`}>
                <Orb size={32} glow={tone(c.family, 2)}>
                  <SignatureFill seed={`c${c.id}`} family={c.family} />
                </Orb>
                <span className="chatrow__body">
                  <span className="chatrow__name">{c.name}</span>
                  <span className="chatrow__meta">
                    {c.kind === 'grupo' ? `Grupo com ${countOf(others, 'pessoa', 'pessoas')}` : 'Conversa direta'} · {countOf(c.messageCount, 'mensagem', 'mensagens')}
                  </span>
                </span>
                {c.lastAt && <span className="chatrow__last">{since(c.lastAt, today)}</span>}
              </a>
            </li>
          )
        })}
      </ul>
      {lastImport && at && (
        <p className="chatlist__import">
          Última importação: <strong>{lastImport.chatName}</strong>, {since(localDay(at), today)} às {time.format(at)}, {lastImport.added ? `com ${countOf(lastImport.added, 'mensagem nova', 'mensagens novas')}` : 'sem mensagens novas'}.{' '}
          <a href="#/importar">Importar outra</a>
        </p>
      )}
    </HomeSection>
  )
}
