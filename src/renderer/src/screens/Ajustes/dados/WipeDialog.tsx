import { useState } from 'react'
import type { UiSyncStatus, WipeOptions } from '../../../../../shared/api.ts'
import { ConfirmDialog } from '../kit/ConfirmDialog'
import { Switch } from '../kit/Switch'
import '../kit/Input.css'

const WORD = 'APAGAR'

const GOES = [
  'Conversas e mensagens',
  'Pessoas e nomes',
  'Fatos, resumos, perfis e respostas',
  'Áudios, fotos, vídeos e fotos de perfil',
  'A conexão com o WhatsApp',
  'Histórico de gastos e respostas marcadas',
]

interface Props {
  sync: UiSyncStatus | null
  onConfirm: (o: WipeOptions, word: string) => void
  onClose: () => void
}

/** The last stop before erasing: what optional parts stay (all of them unless switched off) and the typed word. */
export function WipeDialog({ sync, onConfirm, onClose }: Props) {
  const [o, setO] = useState<WipeOptions>({ keepKeys: true, keepAppearance: true, keepModels: true })
  const [word, setWord] = useState('')
  const ok = word.trim().toUpperCase() === WORD
  const set = (patch: Partial<WipeOptions>) => setO((prev) => ({ ...prev, ...patch }))
  const paired = sync && sync.phase !== 'desligado' && !sync.preview

  return (
    <ConfirmDialog title="Apagar tudo e começar do zero?" confirmLabel="Apagar tudo" danger confirmDisabled={!ok} onConfirm={() => ok && onConfirm(o, word)} onClose={onClose}>
      <p>Some deste computador, sem volta:</p>
      <ul className="aj-wipe__goes">
        {GOES.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
      {paired && (
        <p>
          {sync.phase === 'conectado'
            ? 'Este computador sai da sua conta do WhatsApp.'
            : 'Sem conexão agora: desconecte este computador também em Aparelhos conectados, no celular.'}
        </p>
      )}
      <fieldset className="aj-wipe-keep">
        <legend>Manter neste computador</legend>
        <Switch label="As chaves de API e o modo do motor" checked={o.keepKeys} onChange={(keepKeys) => set({ keepKeys })} />
        <Switch label="A aparência" checked={o.keepAppearance} onChange={(keepAppearance) => set({ keepAppearance })} />
        <Switch label="O motor local e os modelos baixados" checked={o.keepModels} onChange={(keepModels) => set({ keepModels })} />
      </fieldset>
      <label className="aj-wipe-word">
        <span>
          Para confirmar, digite <b>{WORD}</b>
        </span>
        <input className="rk-input" value={word} autoComplete="off" spellCheck={false} data-autofocus onChange={(e) => setWord(e.target.value)} />
      </label>
      <p className="aj-card__hint">O Recall reinicia sozinho, já no começo.</p>
    </ConfirmDialog>
  )
}
