import { recall } from '../../../data/bridge'
import { useIpc } from '../../../data/useIpc'
import { plural } from '../../../lib/format'
import './EvalCases.css'

/** The right answers marked in Buscar and Perguntar, which `npm run eval:real` measures search against. Hidden until there is one. */
export function EvalCases() {
  const cases = useIpc('evalCases:list', [])
  const list = cases.data ?? []
  if (!list.length) return null
  const remove = (id: number) => recall.invoke('evalCases:delete', id).then(cases.reload, cases.reload)

  return (
    <section className="aj-group aj-cases">
      <h3 className="aj-group__title">Respostas marcadas</h3>
      <details className="aj-group__sheet aj-cases__sheet">
        <summary className="rk-num">{plural(list.length, 'pergunta', 'perguntas')}</summary>
        <ul>
          {list.map((c) => (
            <li key={c.id}>
              <span className="aj-cases__q">{c.question}</span>
              <span className="aj-cases__n rk-num">{c.found < c.targets ? `${c.found} de ${c.targets} encontradas` : plural(c.targets, 'mensagem', 'mensagens')}</span>
              <button type="button" className="aj-cases__del" onClick={() => remove(c.id)}>
                Remover
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
