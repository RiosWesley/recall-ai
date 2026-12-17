import type { EngineStatus } from '../../../../../shared/api.ts'
import { Block } from '../parts/SettingsGroup'
import './CloudDisclosure.css'

/** What goes where, as label and destination. */
interface Item {
  what: string
  where: string
}

const TEXT = 'Texto das conversas, com nomes e datas'
const ASK = 'Perguntas e os trechos citados'
const MEDIA = 'Áudios, fotos e vídeos'
const OPENROUTER = 'OpenRouter, para um provedor que não guarda os dados'

/** What leaves, by mode; in the economical mode media goes to Google only when Gemini reads it. */
function sentBy(s: EngineStatus): Item[] {
  const mediaToGoogle = s.routes.some((r) => r.work === 'midia' && r.where === 'nuvem')
  if (s.mode === 'nuvem')
    return [
      { what: TEXT, where: 'Gemini' },
      { what: MEDIA, where: 'Gemini' },
      { what: `Buscas, ${ASK.toLowerCase()}`, where: 'Gemini' },
    ]
  if (s.mode === 'misto')
    return [
      { what: TEXT, where: 'Gemini Flex' },
      { what: MEDIA, where: 'Gemini Flex' },
      { what: ASK, where: 'Gemini' },
    ]
  return [{ what: TEXT, where: OPENROUTER }, { what: ASK, where: OPENROUTER }, ...(mediaToGoogle ? [{ what: MEDIA, where: 'Gemini Flex, do Google' }] : [])]
}

function neverBy(s: EngineStatus): string[] {
  const base = ['O banco de dados', 'Contagens e filtros']
  if (s.mode === 'nuvem') return base
  const mediaHere = s.routes.some((r) => r.work === 'midia' && r.where === 'local')
  return ['Os vetores da busca', ...(s.mode === 'economico' && mediaHere ? ['Nada vai para o Google'] : []), ...base]
}

const FOOT = {
  gemini: 'Direto daqui para o Gemini, com armazenamento desligado; sem servidor do Recall no meio.',
  economico: 'Direto daqui para o OpenRouter, sem servidor do Recall no meio. Na sua conta lá, deixe o registro de pedidos desligado.',
}

/** Exactly what leaves the computer in the chosen mode; and what never does. */
export function CloudDisclosure({ status: s }: { status: EngineStatus }) {
  if (s.mode === 'local')
    return (
      <Block title="O que sai deste computador">
        <section className="aj-card aj-disc__card">
          <h4 className="aj-card__title">Nada</h4>
          <p className="aj-disc__foot">A internet só é usada para baixar o motor e os modelos.</p>
        </section>
      </Block>
    )
  return (
    <Block title="O que sai deste computador">
      <div className="aj-cards aj-disc">
        <section className="aj-card aj-disc__card" aria-labelledby="aj-disc-sent">
          <h4 id="aj-disc-sent" className="aj-card__title">
            Sai
          </h4>
          <ul className="aj-disc__sent">
            {sentBy(s).map((item) => (
              <li key={item.what}>
                <strong>{item.what}</strong>
                {item.where}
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
      <p className="aj-disc__foot">{s.mode === 'economico' ? FOOT.economico : FOOT.gemini}</p>
    </Block>
  )
}
