import { people, useDirectory } from '../../../data/directory'
import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'

const nf = new Intl.NumberFormat('pt-BR')

/** What is stored on this computer, in counts, and where to see what leaves it. */
export function LocalData() {
  useDirectory()
  const o = useIpc('app:overview', [], ['data:changed']).data
  if (!o) return null
  const others = people.filter((p) => !p.isUser).length
  const items = [
    [o.messages, 'mensagem', 'mensagens'],
    [o.chats, 'conversa', 'conversas'],
    [others, 'pessoa', 'pessoas'],
  ] as const
  return (
    <section className="aj-card aj-local" aria-labelledby="aj-local-title">
      <h3 id="aj-local-title" className="aj-card__title">
        Neste computador
      </h3>
      <dl className="aj-local__nums rk-num">
        {items.map(([n, one, many]) => (
          <div key={many}>
            <dt>{n === 1 ? one : many}</dt>
            <dd>{nf.format(n)}</dd>
          </div>
        ))}
      </dl>
      <p className="aj-card__hint">
        O banco de dados fica aqui. O que vai para o Google está em{' '}
        <a
          className="rk-link rk-link--inline"
          href="#/ajustes/ia"
          onClick={(e) => {
            e.preventDefault()
            navigate('/ajustes/ia')
          }}
        >
          Motor de IA
        </a>
        .
      </p>
    </section>
  )
}
