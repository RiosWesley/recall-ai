import { Group, SectionHead } from '../parts/SettingsGroup'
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

/** #/ajustes/atalhos: read-only list, grouped by where they work. */
export function AtalhosSection() {
  return (
    <>
      <SectionHead title="Atalhos de teclado" />
      {groups.map((g) => (
        <Group key={g.title} title={g.title}>
          <dl className="aj-keys">
            {g.keys.map((k) => (
              <div key={k.what} className="aj-keys__row">
                <dt>{k.what}</dt>
                <dd>
                  {k.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Group>
      ))}
    </>
  )
}
