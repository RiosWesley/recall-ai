import type { EngineMode } from '../../../../../shared/api.ts'
import { Block } from '../parts/SettingsGroup'
import './CloudDisclosure.css'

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

const sentBy: Record<Exclude<EngineMode, 'local'>, { when: string; what: string }[]> = {
  nuvem: [{ ...EMBED, what: `${EMBED.what} Depois, o texto de cada mês da conversa, para resumos, fatos e acontecimentos.` }, MEDIA, ASK],
  misto: [READ, MEDIA, ASK_MIXED],
}
const never = ['O banco de dados com suas conversas: fica neste computador', 'Contagens e filtros: são feitos aqui, sem IA']

/** Exactly what leaves the computer in the chosen mode, and when; and what never does. */
export function CloudDisclosure({ mode }: { mode: EngineMode }) {
  if (mode === 'local')
    return (
      <Block title="O que vai para o Google">
        <section className="aj-card aj-disc__card">
          <h4 className="aj-card__title">Nada, no modo local</h4>
          <p className="aj-disc__foot">Leitura das conversas, busca por significado e respostas rodam neste computador. A internet só é usada para baixar o motor e os modelos.</p>
        </section>
      </Block>
    )
  const sent = sentBy[mode]
  return (
    <Block title="O que vai para o Google">
      <div className="aj-cards aj-disc">
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-sent">
          <h4 id="aj-disc-sent" className="aj-card__title">
            Sai deste computador
          </h4>
          <ul className="aj-disc__sent">
            {sent.map((s) => (
              <li key={s.what}>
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
            {(mode === 'misto' ? ['Os trechos das conversas para a busca: os vetores são feitos aqui', ...never] : never).map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      </div>
      <p className="aj-disc__foot">Vai direto daqui para a API do Gemini, sem servidor do Recall no meio. Os pedidos são feitos com armazenamento desligado.</p>
    </Block>
  )
}
