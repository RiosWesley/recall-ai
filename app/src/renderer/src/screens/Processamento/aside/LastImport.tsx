import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'
import { formatRelative, plural } from '../../../lib/format'
import { SideBlock } from './SideBlock'

const nf = new Intl.NumberFormat('pt-BR')

/** The newest import: which conversation, when, and how much of it was new. */
export function LastImport() {
  const run = useIpc('import:history', [], ['data:changed']).data?.[0]
  if (!run) return null
  return (
    <SideBlock title="Última importação">
      <a
        className="prc-side__main prc-side__chat"
        href={`#/conversas/${run.chatId}`}
        onClick={(e) => {
          e.preventDefault()
          navigate(`/conversas/${run.chatId}`)
        }}
      >
        {run.chatName}
      </a>
      <p className="prc-side__note rk-num">
        {formatRelative(run.importedAt).replace(/^./, (c) => c.toUpperCase())} · {run.added ? `${nf.format(run.added)} ${run.added === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'nada novo'}
        {run.alreadyPresent > 0 && `, ${plural(run.alreadyPresent, 'já estava guardada', 'já estavam guardadas')}`}
      </p>
    </SideBlock>
  )
}
