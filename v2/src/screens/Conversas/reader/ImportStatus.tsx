import { formatDateTime } from '../../../lib/format'
import type { ChatInfo } from '../model/chats'
import { PanelSection } from './PanelSection'
import './ImportStatus.css'

/** Which file this came from, what the import could not read, and whether a newer export is worth making. */
export function ImportStatus({ info }: { info: ChatInfo }) {
  const { record, freshness, processing } = info
  if (!record) return null
  return (
    <PanelSection title="Importação">
      <dl className="istatus">
        <div>
          <dt>Arquivo</dt>
          <dd>{record.fileName}</dd>
        </div>
        <div>
          <dt>Importada em</dt>
          <dd className="istatus__num">{formatDateTime(record.importedAt)}</dd>
        </div>
        {record.warning && (
          <div>
            <dt>Não foi lido</dt>
            <dd>{record.warning}</dd>
          </div>
        )}
        <div>
          <dt>Export novo</dt>
          <dd>{processing ? 'Espere esta importação terminar' : freshness.likelyNew ? 'Deve trazer mensagens' : 'Provavelmente nada novo ainda'}</dd>
        </div>
      </dl>
    </PanelSection>
  )
}
