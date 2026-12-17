import type { UiSyncChat } from '../../../../../shared/api.ts'
import { formatRelative, plural } from '../../../lib/format'
import { Switch } from '../kit/Switch'
import { navigate } from '../../../router/useHashRoute'

/** Where a chosen conversation lands, said plainly. */
function mergeText(c: UiSyncChat): string | null {
  const m = c.merge
  if (!c.selected || !m) return c.waiting > 0 ? `${plural(c.waiting, 'mensagem recente entra', 'mensagens recentes entram')} se escolher agora` : null
  const target = m.chatName ? `“${m.chatName}”` : 'a conversa importada'
  switch (m.reason) {
    case 'mensagens':
      return `Junta com ${target}: as mesmas mensagens já estão lá`
    case 'telefone':
      return `Junta com ${target}, pelo número`
    case 'nome':
      return `Junta com ${target}, pelo nome`
    case 'ambigua':
      return m.chatId ? 'Ficou como conversa nova: mais de uma conversa importada tem este nome' : 'Fica como conversa nova: mais de uma conversa importada tem este nome'
    case 'manual':
      return `Junta com ${target}, como você escolheu`
    default:
      return m.chatId ? `Guardada em ${target}` : 'Fica como conversa nova'
  }
}

/** One WhatsApp conversation with its switch: name, kind, last activity and where it merges. */
export function ChatPickRow({ chat: c, disabled, onToggle }: { chat: UiSyncChat; disabled: boolean; onToggle: (on: boolean) => void }) {
  const meta = [c.kind === 'grupo' ? 'Grupo' : 'Conversa', c.lastAt && `ativa ${formatRelative(c.lastAt)}`].filter(Boolean).join(', ')
  const merge = mergeText(c)
  return (
    <li className={`wa-row ${c.selected ? 'is-on' : ''}`}>
      <div className="wa-row__text">
        <span className="wa-row__name">{c.name}</span>
        <span className="wa-row__meta">
          {meta}
          {merge && <span className="wa-row__merge"> · {merge}</span>}
        </span>
      </div>
      {c.selected && c.merge?.reason === 'ambigua' && c.merge.chatId && (
        <button type="button" className="btn wa-row__merge-btn" onClick={() => navigate(`/conversas/${c.merge!.chatId}?juntar`)}>
          Juntar à mão
        </button>
      )}
      <Switch checked={c.selected} onChange={onToggle} label={`Manter “${c.name}” em dia`} hideText disabled={disabled} />
    </li>
  )
}
