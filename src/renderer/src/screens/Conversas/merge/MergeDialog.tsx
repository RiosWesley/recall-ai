import { useState } from 'react'
import { chats, type Chat } from '../../../data/directory'
import { useIpc, type Query } from '../../../data/useIpc'
import type { UiMergePlan } from '../../../../../shared/api.ts'
import { plural } from '../../../lib/format'
import { ConfirmDialog } from '../../Ajustes/kit/ConfirmDialog'
import { SelectField } from '../../Ajustes/kit/SelectField'
import { mergeCandidates } from './candidates'
import './MergeDialog.css'

interface Props {
  from: Chat
  onMerge: (intoId: string) => void
  onClose: () => void
}

/** What merging would do, read from the main process before anything changes. */
function PlanText({ from, plan }: { from: Chat; plan: Query<UiMergePlan> }) {
  if (plan.error) return <p className="mdialog__error" role="alert">{plan.error}</p>
  if (!plan.data) return <p className="mdialog__plan">Comparando as mensagens…</p>
  const { moved, duplicates, into: target } = plan.data
  return (
    <p className="mdialog__plan">
      {moved ? `${plural(moved, 'mensagem entra', 'mensagens entram')} em “${target.name}”` : `Nenhuma mensagem nova entra em “${target.name}”`}
      {duplicates > 0 && `; ${plural(duplicates, 'já estava lá e não se repete', 'já estavam lá e não se repetem')}`}. “{from.name}” deixa de existir como conversa separada, e fatos, resumos e momentos são lidos de novo a partir das mensagens juntas.
    </p>
  )
}

/**
 * Two chats that are one conversation (a synced chat that matched two imported ones, an export
 * imported twice under different names) become one. Asks which, says what will happen, then waits
 * for the confirmation. There is no undo: the dialog says so.
 */
export function MergeDialog({ from, onMerge, onClose }: Props) {
  const { list, likely } = mergeCandidates(from, chats)
  const [into, setInto] = useState(likely?.id ?? '')
  const options = [{ value: '', label: 'Escolha a conversa' }, ...list.map((c) => ({ value: c.id, label: `${c.name} (${plural(c.messageCount, 'mensagem', 'mensagens')})` }))]
  const plan = useIpc('chats:mergePlan', [from.id, into || from.id])
  const ready = !!into && !!plan.data && !plan.error
  return (
    <ConfirmDialog title={`Juntar “${from.name}” com outra conversa`} confirmLabel="Juntar as conversas" confirmDisabled={!ready} onConfirm={() => onMerge(into)} onClose={onClose}>
      <p>Use quando as duas são a mesma conversa, por exemplo uma que veio do WhatsApp e não soube em qual importada entrar. As mensagens que estão nas duas ficam uma vez só.</p>
      {list.length ? (
        <SelectField label="Juntar com" options={options} value={into} onChange={setInto} data-autofocus />
      ) : (
        <p className="mdialog__plan">Não há outra {from.kind === 'grupo' ? 'conversa em grupo' : 'conversa individual'} para juntar.</p>
      )}
      {into && <PlanText from={from} plan={plan} />}
      <p className="mdialog__note">Não dá para desfazer depois.</p>
    </ConfirmDialog>
  )
}
