import type { EngineStatus } from '../../../../../shared/api.ts'
import { Block } from '../parts/SettingsGroup'
import './CloudDisclosure.css'

interface Item {
  when: string
  what: string
}

const READ = {
  when: 'Quando uma conversa é processada',
  what: 'O texto de cada mês da conversa, com nome de quem enviou e data, para resumos, fatos e acontecimentos; depois os fatos de cada pessoa, para o perfil.',
}
const EMBED = {
  when: 'Quando uma conversa é processada',
  what: 'O texto das mensagens, em trechos de até 320 palavras com nome de quem enviou e data, para a busca por significado.',
}
const ASK = {
  when: 'Quando você busca ou pergunta',
  what: 'O texto da busca. Em Perguntar, também as mensagens que a busca escolheu como fonte, com nome de quem enviou, conversa e data.',
}
const MEDIA = {
  when: 'Quando uma conversa com mídia é processada',
  what: 'Os áudios, fotos e vídeos guardados (do .zip ou da sincronização), para transcrever e descrever. Arquivos grandes sobem pela Files API e são apagados logo depois da leitura.',
}
const ASK_MIXED = {
  when: 'Quando você pergunta',
  what: 'A pergunta e as mensagens que a busca escolheu como fonte, com nome de quem enviou, conversa e data. A busca em si roda aqui.',
}

const OPENROUTER = 'vai ao OpenRouter, que o repassa a um provedor do DeepSeek V4.1 Flash escolhido pela regra de não guardar nem treinar com os dados'

/** What leaves, by mode; in the economical mode media goes to Google only when Gemini reads it. */
function sentBy(s: EngineStatus): Item[] {
  const mediaInCloud = s.routes.some((r) => r.work === 'midia' && r.where === 'nuvem')
  if (s.mode === 'nuvem') return [{ ...EMBED, what: `${EMBED.what} Depois, o texto de cada mês da conversa, para resumos, fatos e acontecimentos.` }, MEDIA, ASK]
  if (s.mode === 'misto') return [READ, MEDIA, ASK_MIXED]
  return [
    { ...READ, what: `O texto de cada mês da conversa, com nome de quem enviou e data, ${OPENROUTER}; depois os fatos de cada pessoa, para o perfil.` },
    { ...ASK_MIXED, what: 'A pergunta e as mensagens que a busca escolheu como fonte, com nome de quem enviou, conversa e data, pelo mesmo caminho. A busca em si roda aqui.' },
    ...(mediaInCloud ? [{ ...MEDIA, what: `${MEDIA.what} Esta parte vai ao Google, porque o Gemini lê a mídia enquanto o leitor de mídia não está neste computador.` }] : []),
  ]
}

const NEVER = ['O banco de dados com suas conversas: fica neste computador', 'Contagens e filtros: são feitos aqui, sem IA']

function neverBy(s: EngineStatus): string[] {
  const vectors = 'Os trechos das conversas para a busca: os vetores são feitos aqui'
  if (s.mode === 'misto') return [vectors, ...NEVER]
  if (s.mode !== 'economico') return NEVER
  const mediaHere = !s.routes.some((r) => r.work === 'midia' && r.where === 'nuvem')
  return [vectors, ...(mediaHere ? ['Nada vai para o Google: áudios, fotos e vídeos são lidos aqui'] : []), ...NEVER]
}

const FOOT: Record<'nuvem' | 'misto' | 'economico', string> = {
  nuvem: 'Vai direto daqui para a API do Gemini, sem servidor do Recall no meio. Os pedidos são feitos com armazenamento desligado.',
  misto: 'Vai direto daqui para a API do Gemini, sem servidor do Recall no meio. Os pedidos são feitos com armazenamento desligado.',
  economico:
    'Vai direto daqui para a API do OpenRouter, sem servidor do Recall no meio. Cada pedido exige um provedor que não guarda nem treina com os dados; o provedor oficial da DeepSeek fica de fora por guardar. Na sua conta do OpenRouter, deixe desligado o registro de pedidos.',
}

/** Exactly what leaves the computer in the chosen mode, and when; and what never does. */
export function CloudDisclosure({ status: s }: { status: EngineStatus }) {
  if (s.mode === 'local')
    return (
      <Block title="O que sai deste computador">
        <section className="aj-card aj-disc__card">
          <h4 className="aj-card__title">Nada, no modo local</h4>
          <p className="aj-disc__foot">Leitura das conversas, busca por significado e respostas rodam neste computador. A internet só é usada para baixar o motor e os modelos.</p>
        </section>
      </Block>
    )
  return (
    <Block title="O que sai deste computador">
      <div className="aj-cards aj-disc">
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-sent">
          <h4 id="aj-disc-sent" className="aj-card__title">
            Sai deste computador
          </h4>
          <ul className="aj-disc__sent">
            {sentBy(s).map((item) => (
              <li key={item.what}>
                <strong>{item.when}</strong>
                {item.what}
              </li>
            ))}
          </ul>
        </section>
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-never">
          <h4 id="aj-disc-never" className="aj-card__title">
            Nunca sai
          </h4>
          <ul className="aj-disc__never">
            {neverBy(s).map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      </div>
      <p className="aj-disc__foot">{FOOT[s.mode]}</p>
    </Block>
  )
}
