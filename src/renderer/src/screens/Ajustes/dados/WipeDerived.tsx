import { useState } from 'react'
import type { DerivedCounts } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { errorText } from '../../../data/useIpc'
import { ConfirmDialog } from '../kit/ConfirmDialog'
import { Block } from '../parts/SettingsGroup'

const nf = new Intl.NumberFormat('pt-BR')
const n = (v: number, one: string, many: string) => `${nf.format(v)} ${v === 1 ? one : many}`

function list(c: DerivedCounts): string[] {
  return [
    c.facts && n(c.facts, 'fato', 'fatos'),
    c.events && n(c.events, 'acontecimento', 'acontecimentos'),
    c.summaries && n(c.summaries, 'resumo', 'resumos'),
    c.profiles && n(c.profiles, 'perfil', 'perfis'),
    c.embeddings && n(c.embeddings, 'vetor da busca por significado', 'vetores da busca por significado'),
    c.mediaTexts && n(c.mediaTexts, 'leitura de mídia', 'leituras de mídia'),
  ].filter((x): x is string => !!x)
}

/** Erases what a model wrote (facts, summaries, bios, vectors, media readings) and queues it again. Messages stay. */
export function WipeDerived({ counts, onDone }: { counts: DerivedCounts; onDone: (text: string) => void }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const items = list(counts)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      await recall.invoke('data:wipeDerived')
      onDone('Apagado; tudo voltou para a fila')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Block title="Refazer o que a IA gerou">
      <section className="aj-card aj-wipe" aria-label="Apagar só o que a IA gerou">
        <p className="aj-wipe__body">{items.length ? items.join(' · ') : 'A IA ainda não gerou nada.'}</p>
        <p className="aj-card__hint">As mensagens ficam; a IA refaz tudo, e nos modos pagos isso custa de novo.</p>
        <div className="aj-wipe__actions">
          <button type="button" className="btn" disabled={!items.length || busy} onClick={() => setAsking(true)}>
            {busy ? 'Parando o trabalho em andamento…' : 'Apagar só o que a IA gerou'}
          </button>
        </div>
        {error && (
          <p className="aj-wipe__error" role="alert">
            {error}
          </p>
        )}
      </section>
      {asking && (
        <ConfirmDialog title="Apagar o que a IA gerou?" confirmLabel="Apagar e refazer" danger onConfirm={() => void run()} onClose={() => setAsking(false)}>
          <p>Some:</p>
          <ul className="aj-wipe__goes">
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p>Ficam as mensagens, as pessoas, os nomes e as perguntas feitas. Não dá para desfazer.</p>
        </ConfirmDialog>
      )}
    </Block>
  )
}
