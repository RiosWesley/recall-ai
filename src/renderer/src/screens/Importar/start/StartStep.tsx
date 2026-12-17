import { OtherWay } from '../../../components/OtherWay/OtherWay'
import { DropZone } from './DropZone'
import { ImportHistory } from './ImportHistory'
import './StartStep.css'

/** Drop zone first, the way to keep chats current without exporting, then the history of what is already here. */
export function StartStep({ onFiles, onPick }: { onFiles: (files: { path: string; name: string }[]) => void; onPick: () => void }) {
  return (
    <div className="imp-start">
      <DropZone onFiles={onFiles} onPick={onPick} />
      <OtherWay lead="O arquivo traz o histórico. Para as mensagens novas chegarem sozinhas:" action="Conectar o WhatsApp" icon="sync" to="/ajustes/whatsapp" />
      <ImportHistory />
    </div>
  )
}
