import { useState } from 'react'
import type { WipeOptions } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { errorText, useIpc } from '../../../data/useIpc'
import { Block } from '../parts/SettingsGroup'
import { WipeDialog } from './WipeDialog'

const GOES = [
  'todas as conversas e mensagens',
  'pessoas, nomes e junções',
  'fatos, acontecimentos, resumos, perfis e respostas',
  'a busca por palavras e por significado e a fila de tarefas',
  'áudios, fotos, vídeos e fotos de perfil',
  'a conexão com o WhatsApp e o que ela sabe das conversas',
  'o histórico de gastos e as respostas marcadas',
]

/** "Apagar tudo e começar do zero": asks what optional parts to keep and for a typed word, then the app restarts in its first run. */
export function WipeAll() {
  const sync = useIpc('sync:status', [], ['sync:changed']).data
  const [asking, setAsking] = useState(false)
  const [state, setState] = useState<'idle' | 'apagando'>('idle')
  const [error, setError] = useState<string | null>(null)

  const run = async (o: WipeOptions, word: string) => {
    setState('apagando')
    setError(null)
    try {
      // the app closes and opens again in its first run: this call does not come back when it works
      await recall.invoke('data:wipeAll', o, word)
    } catch (err) {
      setState('idle')
      setError(errorText(err))
    }
  }

  return (
    <Block title="Apagar tudo">
      <section className="aj-card aj-wipe aj-wipe--all" aria-label="Apagar tudo e começar do zero">
        <p className="aj-wipe__body">O Recall volta a ser como no primeiro dia. Some de vez:</p>
        <ul className="aj-wipe__goes">
          {GOES.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        <p className="aj-card__hint">
          Os arquivos exportados do WhatsApp que você importou continuam onde estavam. Antes de apagar, você escolhe se mantém as chaves de API, a aparência e os modelos
          baixados.
        </p>
        <div className="aj-wipe__actions">
          <button type="button" className="btn aj-wipe__danger" disabled={state === 'apagando'} onClick={() => setAsking(true)}>
            {state === 'apagando' ? 'Apagando; o Recall fecha e abre de novo…' : 'Apagar tudo e começar do zero'}
          </button>
        </div>
        {error && (
          <p className="aj-wipe__error" role="alert">
            {error}
          </p>
        )}
      </section>
      {asking && <WipeDialog sync={sync ?? null} onConfirm={(o, word) => void run(o, word)} onClose={() => setAsking(false)} />}
    </Block>
  )
}
