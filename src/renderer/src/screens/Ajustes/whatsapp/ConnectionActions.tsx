import { useState } from 'react'
import type { UiSyncStatus } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { ConfirmDialog } from '../kit/ConfirmDialog'
import { useAction } from './useSync'

/** "Sincronizar agora" (the one main action here) and disconnecting, which asks first. */
export function ConnectionActions({ status: s, retry }: { status: UiSyncStatus; retry?: boolean }) {
  const [asking, setAsking] = useState(false)
  const { busy, error, run } = useAction()
  return (
    <div className="wa-actions">
      <div className="wa-actions__row">
        <button type="button" className="btn btn--primary" disabled={s.busy || busy} onClick={() => run(() => recall.invoke('sync:now'))}>
          {s.busy ? 'Sincronizando…' : retry ? 'Tentar de novo' : 'Sincronizar agora'}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => setAsking(true)}>
          Desconectar
        </button>
      </div>
      {error && (
        <p className="wa-last__error" role="alert">
          {error}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          title="Desconectar o WhatsApp?"
          confirmLabel="Desconectar"
          danger
          onConfirm={() => void run(() => recall.invoke('sync:disconnect'))}
          onClose={() => setAsking(false)}
        >
          <p>Este computador sai dos dispositivos conectados do seu WhatsApp e a sessão guardada aqui é apagada.</p>
          <p>As mensagens que a conexão já trouxe continuam no Recall. Para voltar a sincronizar, é preciso ler o código de novo.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
