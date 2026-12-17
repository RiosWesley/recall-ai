import type { UiSyncStatus } from '../../../../../shared/api.ts'
import { formatRelative, plural } from '../../../lib/format'

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

const when = (iso: string) => `${formatRelative(iso)} às ${time.format(new Date(iso))}`

/** What the last pass brought, what came after it, and when the next one runs. */
export function LastSync({ status: s }: { status: UiSyncStatus }) {
  const last = s.lastPass
  return (
    <div className="wa-last" role="status">
      {s.busy ? (
        <p className="wa-last__main">Sincronizando agora…</p>
      ) : last ? (
        <p className="wa-last__main">
          Última sincronização {when(last.at)}: {last.added ? plural(last.added, 'mensagem nova', 'mensagens novas') : 'nenhuma mensagem nova'}
          {last.merged > 0 && `, ${plural(last.merged, 'já estava importada', 'já estavam importadas')}`}.
        </p>
      ) : (
        <p className="wa-last__main">Ainda não houve sincronização.</p>
      )}
      {last?.error && <p className="wa-last__error">{last.error}</p>}
      <p className="wa-last__more">
        {s.sinceLastPass === 1 && 'Depois disso, chegou 1 mensagem. '}
        {s.sinceLastPass > 1 && `Depois disso, chegaram ${s.sinceLastPass} mensagens. `}
        {s.nextAt && `A próxima é por volta das ${time.format(new Date(s.nextAt))}, enquanto o Recall estiver aberto.`}
      </p>
    </div>
  )
}
