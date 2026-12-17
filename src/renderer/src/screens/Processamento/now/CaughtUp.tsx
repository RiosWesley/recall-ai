import { navigate } from '../../../router/useHashRoute'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import { useIpc } from '../../../data/useIpc'
import { waitingLabel } from '../../Ajustes/ia/engineText'
import './CaughtUp.css'

const nf = new Intl.NumberFormat('pt-BR')

/** Nothing to do: the bead sits full and still. Says what is ready, not just "ok". */
export function CaughtUp({ waitingForKey }: { waitingForKey: number }) {
  const o = useIpc('app:overview', [], ['data:changed']).data
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  const byKey = !engine || engine.missing === 'chave'
  const empty = o && o.chats === 0
  return (
    <section className="prc-calm" aria-labelledby="prc-calm-title">
      <LiquidOrb size={260} level={empty ? 0 : 1} family="matcha" />
      <div className="prc-calm__text">
        <h2 id="prc-calm-title" className="prc-calm__title">
          {empty ? 'Nada para processar' : waitingForKey ? waitingLabel(engine) : 'Nada na fila'}
        </h2>
        {o && !empty && (
          <p className="prc-calm__body rk-num">
            {o.chats} {o.chats === 1 ? 'conversa' : 'conversas'} e {nf.format(o.messages)} mensagens guardadas
            {waitingForKey ? `. ${waitingForKey} tarefas de IA esperam ${byKey ? 'a chave' : 'o motor local'}; a busca por palavras já funciona.` : ''}
          </p>
        )}
        <p className="prc-calm__hint">
          <a
            className="rk-link rk-link--inline"
            href={waitingForKey ? '#/ajustes/ia' : '#/importar'}
            onClick={(e) => {
              e.preventDefault()
              navigate(waitingForKey ? '/ajustes/ia' : '/importar')
            }}
          >
            {waitingForKey ? (byKey ? 'Configurar a chave' : 'Baixar o motor local') : 'Importar conversa'}
          </a>
        </p>
      </div>
    </section>
  )
}
