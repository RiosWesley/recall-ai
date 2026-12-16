import { useMemo } from 'react'
import { useHashParams } from '../Buscar/useHashParams'
import { resolve } from './answers'
import { AskRail } from './AskRail'
import { AskStart } from './AskStart'
import { AnswerView } from './AnswerView'
import './PerguntarScreen.css'

/**
 * Questions answered only from the conversations, every clause tied to its messages.
 * State: #/perguntar?p=<question id or text>&c=<open citation>. The palette sends ?id= or ?q=;
 * ?q= (and &nova=1 from the field) is a question asked now, so its answer streams in.
 */
export function PerguntarScreen() {
  const { params, set } = useHashParams()
  const p = params.get('p') ?? params.get('id') ?? params.get('q') ?? ''
  const fresh = params.has('q') || params.get('nova') === '1'
  const cited = Number(params.get('c')) || undefined
  const answer = useMemo(() => (p.trim() ? resolve(p) : undefined), [p])

  const ask = (text: string) => set({ p: text, nova: '1', c: undefined, id: undefined, q: undefined }, true)
  const open = (id: string) => set({ p: id, nova: undefined, c: undefined, id: undefined, q: undefined }, true)
  const clear = () => set({ p: undefined, nova: undefined, c: undefined, id: undefined, q: undefined }, true)

  return (
    <div className="perguntar">
      <AskRail current={answer} onOpen={open} onNew={clear} />
      <section className="perguntar__main" aria-label={answer ? 'Resposta' : 'Nova pergunta'}>
        {answer ? (
          <AnswerView
            key={p}
            answer={answer}
            stream={fresh}
            cited={cited}
            onCite={(c) => set({ c: c ? String(c) : undefined })}
            onAsk={ask}
          />
        ) : (
          <AskStart onAsk={ask} />
        )}
      </section>
    </div>
  )
}
