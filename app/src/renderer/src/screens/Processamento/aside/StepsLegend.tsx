import { CHAT_KINDS, kinds, type Kind } from '../queue'
import { SideBlock } from './SideBlock'

// What each column of the table makes, in the order the queue runs them.
const makes: Partial<Record<Kind, string>> = {
  index: 'Busca por palavras, feita aqui',
  embed: 'Busca pelo sentido da frase',
  extract: 'Fatos sobre as pessoas e momentos da linha do tempo',
  summarize: 'Um resumo por mês de conversa',
}

/** The table's short column names, spelled out once. */
export function StepsLegend() {
  return (
    <SideBlock title="Etapas de cada conversa">
      <dl className="prc-side__steps">
        {CHAT_KINDS.map((k) => (
          <div key={k}>
            <dt>
              {kinds[k].short}
              {kinds[k].needsKey && <span className="prc-side__ai">IA</span>}
            </dt>
            <dd>{makes[k]}</dd>
          </div>
        ))}
      </dl>
    </SideBlock>
  )
}
