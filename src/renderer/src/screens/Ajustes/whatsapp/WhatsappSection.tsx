import type { UiSyncStatus } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { SectionHero } from '../parts/SettingsGroup'
import { ChatPicker } from './ChatPicker'
import { ConnectionActions } from './ConnectionActions'
import { LastSync } from './LastSync'
import { QrPanel } from './QrPanel'
import { RiskNotice } from './RiskNotice'
import { useAction, useSync } from './useSync'
import './WhatsappSection.css'

const titles: Record<UiSyncStatus['phase'], string> = {
  desligado: 'WhatsApp desconectado',
  qr: 'Leia o código no celular',
  conectando: 'Conectando…',
  conectado: 'WhatsApp conectado',
  erro: 'A conexão parou',
}

function lead(s: UiSyncStatus): string {
  if (s.phase === 'desligado') return 'Conecte o seu WhatsApp para manter em dia as conversas que você escolher, sem exportar de novo.'
  if (s.phase === 'qr') return 'O Recall aparece no celular como um WhatsApp Web. Ele só lê.'
  if (s.phase === 'conectando') return s.progress !== null ? `Recebendo as conversas recentes do celular: ${s.progress}%.` : 'Esperando o WhatsApp confirmar a conexão.'
  const who = [s.account?.name, s.account?.phone].filter(Boolean).join(', ')
  if (s.phase === 'conectado') return who ? `${who}. O Recall só lê: não envia, não marca como lido, não aparece online.` : 'O Recall só lê: não envia, não marca como lido, não aparece online.'
  return s.message ?? 'A conexão com o WhatsApp caiu.'
}

/** #/ajustes/whatsapp: connecting the account (after the warning), the conversations to keep, the last sync. */
export function WhatsappSection() {
  const { status, chats } = useSync()
  const { busy, error, run } = useAction()
  const s = status.data
  if (!s) return <SectionHero id="whatsapp" title={status.error ? 'Erro ao ler a conexão' : 'Lendo…'}>{status.error && <p className="aj-hero__body">{status.error}</p>}</SectionHero>

  const paired = s.phase === 'conectado' || (s.phase === 'erro' && s.account !== null)
  return (
    <>
      <SectionHero id="whatsapp" title={titles[s.phase]}>
        <p className="aj-hero__body">{lead(s)}</p>
        {s.phase === 'desligado' && s.message && <p className="wa-notice">{s.message}</p>}
        {paired && <LastSync status={s} />}
        {paired && <ConnectionActions status={s} retry={s.phase === 'erro'} />}
        {s.phase === 'erro' && !paired && (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={() => run(() => recall.invoke('sync:cancel'))}>
            Começar de novo
          </button>
        )}
        {error && (
          <p className="wa-last__error" role="alert">
            {error}
          </p>
        )}
      </SectionHero>
      {s.phase === 'desligado' && <RiskNotice busy={busy} onConnect={() => run(() => recall.invoke('sync:connect', true))} />}
      {s.phase === 'qr' && s.qr && <QrPanel qr={s.qr} busy={busy} onCancel={() => run(() => recall.invoke('sync:cancel'))} />}
      {paired && <ChatPicker chats={chats.data} loading={chats.loading} />}
    </>
  )
}
