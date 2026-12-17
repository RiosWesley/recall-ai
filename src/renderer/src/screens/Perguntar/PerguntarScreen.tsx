import { useHashParams } from '../Buscar/useHashParams'
import { AskRail } from './AskRail'
import { AskStart } from './AskStart'
import { AnswerView } from './AnswerView'
import './PerguntarScreen.css'

/**
 * Questions answered only from the conversations, every clause tied to its messages.
 * State: #/perguntar?p=<question>&c=<open citation>. The top search sends ?q=.
 */
export function PerguntarScreen() {
  const { params, set } = useHashParams()
  const p = (params.get('p') ?? params.get('q') ?? '').trim()
  const cited = Number(params.get('c')) || undefined

  const ask = (text: string) => set({ p: text, c: undefined, q: undefined }, true)
  const clear = () => set({ p: undefined, c: undefined, q: undefined }, true)

  return (
    <div className="perguntar">
      <AskRail current={p} onOpen={ask} onNew={clear} />
      <section className="perguntar__main" aria-label={p ? 'Resposta' : 'Nova pergunta'}>
        {p ? <AnswerView key={p} question={p} cited={cited} onCite={(c) => set({ c: c ? String(c) : undefined })} onAsk={ask} /> : <AskStart onAsk={ask} />}
      </section>
    </div>
  )
}
