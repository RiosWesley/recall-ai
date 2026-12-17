import { SectionHero } from '../parts/SettingsGroup'
import './AtalhosSection.css'

// Only shortcuts the app really handles (shell/search, Buscar, ChatReader, the side sheets).
const groups: { title: string; keys: { keys: string[]; what: string }[] }[] = [
  {
    title: 'Em qualquer tela',
    keys: [
      { keys: ['Ctrl', 'K'], what: 'Ir para a busca' },
      { keys: ['A…Z'], what: 'Começar a digitar fora de um campo já busca' },
      { keys: ['Esc'], what: 'Fechar a ficha de uma pessoa ou de um momento' },
      { keys: ['Tab'], what: 'Ir para o próximo controle' },
      { keys: ['Shift', 'Tab'], what: 'Voltar para o controle anterior' },
    ],
  },
  {
    title: 'Na busca',
    keys: [
      { keys: ['↑', '↓'], what: 'Andar pelos resultados' },
      { keys: ['Enter'], what: 'Abrir o resultado escolhido, ou todos em Buscar' },
      { keys: ['Ctrl', 'Enter'], what: 'Perguntar com o mesmo texto' },
      { keys: ['Esc'], what: 'Fechar a busca' },
    ],
  },
  {
    title: 'Em Buscar e numa conversa',
    keys: [{ keys: ['/'], what: 'Ir para o campo de busca da tela' }],
  },
]

const Keys = ({ keys }: { keys: string[] }) => (
  <span className="aj-keys__caps">
    {keys.map((key) => (
      <kbd key={key}>{key}</kbd>
    ))}
  </span>
)

/** #/ajustes/atalhos: read-only, the main one large, the rest grouped by where they work. */
export function AtalhosSection() {
  return (
    <>
      <SectionHero id="atalhos" title="Buscar de qualquer tela">
        <p className="aj-hero__body">Comece a digitar ou use o atalho: os resultados aparecem enquanto você escreve, e o mesmo texto vira pergunta com Ctrl Enter.</p>
        <Keys keys={['Ctrl', 'K']} />
      </SectionHero>
      <div className="aj-cards">
        {groups.map((g) => (
          <section key={g.title} className="aj-card aj-keys" aria-label={g.title}>
            <h3 className="aj-card__title">{g.title}</h3>
            <dl>
              {g.keys.map((k) => (
                <div key={k.what} className="aj-keys__row">
                  <dt>{k.what}</dt>
                  <dd>
                    <Keys keys={k.keys} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  )
}
