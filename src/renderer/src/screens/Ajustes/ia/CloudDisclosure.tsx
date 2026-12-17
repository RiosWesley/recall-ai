import { Block } from '../parts/SettingsGroup'
import './CloudDisclosure.css'

const sent = [
  {
    when: 'Quando uma conversa é processada',
    what: 'O texto das mensagens, em trechos de até 320 palavras com nome de quem enviou e data, para a busca por significado. Depois, o texto de cada mês da conversa, para resumos, fatos e eventos.',
  },
  {
    when: 'Quando você busca ou pergunta',
    what: 'O texto da busca. Em Perguntar, também as mensagens que a busca escolheu como fonte, com nome de quem enviou, conversa e data.',
  },
]
const never = ['O banco de dados com suas conversas: fica neste computador', 'Arquivos de mídia que vierem no .zip', 'Contagens e filtros: são feitos aqui, sem IA']

/** Exactly what leaves the computer with Gemini, and when; and what never does. */
export function CloudDisclosure() {
  return (
    <Block title="O que vai para o Google">
      <div className="aj-cards aj-disc">
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-sent">
          <h4 id="aj-disc-sent" className="aj-card__title">
            Sai deste computador
          </h4>
          <ul className="aj-disc__sent">
            {sent.map((s) => (
              <li key={s.when}>
                <strong>{s.when}</strong>
                {s.what}
              </li>
            ))}
          </ul>
        </section>
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-never">
          <h4 id="aj-disc-never" className="aj-card__title">
            Nunca sai
          </h4>
          <ul className="aj-disc__never">
            {never.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      </div>
      <p className="aj-disc__foot">Vai direto daqui para a API do Gemini, sem servidor do Recall no meio. Os pedidos são feitos com armazenamento desligado.</p>
    </Block>
  )
}
