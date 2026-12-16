import { useState } from 'react'
import { data } from '../../../fixtures/index.ts'
import { navigate, useHashRoute } from '../../../router/useHashRoute'
import { Glyph } from '../kit/Glyph'
import { SelectField } from '../kit/SelectField'
import { Switch } from '../kit/Switch'
import { useSaved } from '../kit/SavedNote'
import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import { DeleteAllDialog } from './DeleteAllDialog'
import { StorageUse } from './StorageUse'
import './PrivacidadeSection.css'

/** #/ajustes/privacidade (&confirmar=apagar opens the delete confirmation) */
export function PrivacidadeSection() {
  const confirming = useHashRoute().params.get('confirmar') === 'apagar'
  const [lock, setLock] = useState(false)
  const [after, setAfter] = useState('15')
  const [note, flash] = useSaved()
  const { storagePath } = data.settings.privacy
  return (
    <>
      <SectionHead title="Privacidade e dados" note={note} />

      <Group title="Onde está guardado">
        <Row label="Pasta do Recall" hint={storagePath}>
          <button type="button" className="btn">
            <Glyph name="folder" size={16} />
            Abrir pasta
          </button>
        </Row>
        <StorageUse />
      </Group>

      <Group title="Proteção">
        <Row label="Pedir o PIN do Windows ao abrir">
          <Switch
            label="Pedir o PIN do Windows ao abrir"
            hideText
            checked={lock}
            onChange={(v) => {
              setLock(v)
              flash(v ? 'O Recall vai pedir o PIN ao abrir' : 'O Recall abre sem pedir o PIN')
            }}
          />
        </Row>
        <Row label="Bloquear depois de">
          <SelectField
            label="Bloquear depois de"
            hideLabel
            value={after}
            disabled={!lock}
            options={[
              { value: '5', label: '5 minutos' },
              { value: '15', label: '15 minutos' },
              { value: '60', label: '1 hora' },
              { value: 'nunca', label: 'Só ao fechar' },
            ]}
            onChange={(v) => {
              setAfter(v)
              flash('Tempo de bloqueio salvo')
            }}
          />
        </Row>
      </Group>

      <Group title="Levar ou apagar">
        <Row label="Exportar tudo" hint="Um .zip de cerca de 30 MB, sem os modelos de IA">
          <button type="button" className="btn">
            <Glyph name="download" size={16} />
            Exportar tudo
          </button>
        </Row>
        <Row label="Apagar tudo">
          <button type="button" className="btn aj-danger" onClick={() => navigate('/ajustes/privacidade?confirmar=apagar')}>
            <Glyph name="trash" size={16} />
            Apagar tudo…
          </button>
        </Row>
      </Group>

      {confirming && <DeleteAllDialog onClose={() => navigate('/ajustes/privacidade')} onDeleted={() => navigate('/importar?passo=primeira-vez')} />}
    </>
  )
}
