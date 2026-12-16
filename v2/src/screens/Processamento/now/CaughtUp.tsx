import { data } from '../../../fixtures/index.ts'
import { navigate } from '../../../router/useHashRoute'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import './CaughtUp.css'

const nf = new Intl.NumberFormat('pt-BR')

/** Nothing to do: the bead sits full and still. Says what is ready, not just "ok". */
export function CaughtUp() {
  return (
    <section className="prc-calm" aria-labelledby="prc-calm-title">
      <LiquidOrb size={260} level={1} family="matcha" />
      <div className="prc-calm__text">
        <h2 id="prc-calm-title" className="prc-calm__title">
          Nada na fila
        </h2>
        <p className="prc-calm__body rk-num">
          {data.chats.length} conversas e {nf.format(data.messages.length)} mensagens prontas · última tarefa hoje às 09:02
        </p>
        <p className="prc-calm__hint">
          <a
            className="rk-link rk-link--inline"
            href="#/importar"
            onClick={(e) => {
              e.preventDefault()
              navigate('/importar')
            }}
          >
            Importar conversa
          </a>
        </p>
      </div>
    </section>
  )
}
