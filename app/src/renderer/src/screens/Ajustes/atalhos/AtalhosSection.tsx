import { SectionHero } from '../parts/SettingsGroup'
import './AtalhosSection.css'

// Only shortcuts the app really handles (App.tsx, CommandPalette, PersonSheet).
const groups: { title: string; keys: { keys: string[]; what: string }[] }[] = [
  {
    title: 'Em qualquer tela',
    keys: [
      { keys: ['Ctrl', 'K'], what: 'Buscar ou perguntar' },
      { keys: ['Esc'], what: 'Fechar a busca ou a ficha de uma pessoa' },
      { keys: ['Tab'], what: 'Ir para o próximo controle' },
      { keys: ['Shift', 'Tab'], what: 'Voltar para o controle anterior' },
    ],
  },
  {
    title: 'Na busca (Ctrl K)',
    keys: [
      { keys: ['↑', '↓'], what: 'Andar pelos resultados' },
      { keys: ['Enter'], what: 'Abrir o resultado escolhido' },
    ],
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
      <SectionHero id="atalhos" title="Buscar ou perguntar">
        <p className="aj-hero__body">De qualquer tela, sem tirar a mão do teclado.</p>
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
