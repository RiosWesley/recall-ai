import { useState } from 'react'
import { data } from '../../../fixtures/index.ts'
import { plural } from '../../../lib/format'
import { ConfirmDialog } from '../kit/ConfirmDialog'
import './DeleteAllDialog.css'

const nf = new Intl.NumberFormat('pt-BR')
const PHRASE = 'apagar tudo'

interface Props {
  onClose: () => void
  onDeleted: () => void
}

/** Destructive, so it names exactly what is lost and asks for the phrase typed out. */
export function DeleteAllDialog({ onClose, onDeleted }: Props) {
  const [typed, setTyped] = useState('')
  const [models, setModels] = useState(false)
  const lost = [
    `${plural(data.chats.length, 'conversa', 'conversas')} e ${nf.format(data.messages.length)} mensagens`,
    `${plural(data.people.length - 1, 'pessoa', 'pessoas')} e ${plural(data.facts.length, 'fato', 'fatos')} sobre elas, incluindo as junções que você confirmou`,
    `${plural(data.timeline.length, 'evento', 'eventos')} da linha do tempo`,
    `${plural(data.questions.length, 'pergunta salva', 'perguntas salvas')} e suas respostas`,
    `Os índices de busca (${data.settings.privacy.indexSizeMb} MB)`,
  ]
  return (
    <ConfirmDialog
      danger
      title="Apagar tudo do Recall?"
      confirmLabel="Apagar tudo"
      confirmDisabled={typed.trim().toLowerCase() !== PHRASE}
      onConfirm={onDeleted}
      onClose={onClose}
    >
      <p>Isto apaga deste computador, sem lixeira e sem volta:</p>
      <ul className="aj-lost">
        {lost.map((l) => (
          <li key={l} className="rk-num">
            {l}
          </li>
        ))}
      </ul>
      <p>Os arquivos exportados e as conversas no celular continuam onde estão</p>
      <label className="aj-lost__models">
        <input type="checkbox" checked={models} onChange={(e) => setModels(e.target.checked)} />
        Apagar também os modelos de IA baixados (5,2 GB)
      </label>
      <label className="aj-lost__confirm">
        <span>
          Para confirmar, escreva <strong>{PHRASE}</strong>
        </span>
        <input className="rk-input" data-autofocus value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
      </label>
    </ConfirmDialog>
  )
}
