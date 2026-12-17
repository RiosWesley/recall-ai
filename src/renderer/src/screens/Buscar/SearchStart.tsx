import { Icon } from '../../components/Icon/Icon'
import { useIpc } from '../../data/useIpc'
import './SearchStart.css'

/** Phrasings the search reads as filters; they show the syntax, not anything in your data. */
const EXAMPLES = [
  { q: 'receita de bolo em 2024', note: 'o ano vira filtro de data' },
  { q: 'o que eu disse sobre o aluguel', note: '“eu disse” mostra só as suas mensagens' },
  { q: 'viagem mês passado', note: 'períodos relativos a hoje' },
]

interface Props {
  onPick: (q: string) => void
}

/** Before typing: how the search reads a query, and whether meaning search is on. */
export function SearchStart({ onPick }: Props) {
  const engine = useIpc('engine:status', [], ['data:changed']).data
  return (
    <div className="sstart">
      <div className="sstart__side">
        <section aria-labelledby="sstart-ex">
          <h2 id="sstart-ex" className="sstart__title">
            Busque como você lembra
          </h2>
          <ul className="sstart__examples">
            {EXAMPLES.map((e) => (
              <li key={e.q}>
                <button type="button" className="sstart__example" onClick={() => onPick(e.q)}>
                  <span className="sstart__exq">
                    <Icon name="search" size={16} /> “{e.q}”
                  </span>
                  <span className="sstart__counts">{e.note}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {engine && (
        <p className="sstart__foot">
          {!engine.configured
            ? 'Busca só pelas palavras. Com o motor de IA pronto em Ajustes, a busca também encontra mensagens pelo significado.'
            : engine.routes.some((r) => r.work === 'busca' && r.where === 'local')
              ? 'Busca pelas palavras e pelo significado, tudo neste computador: o texto digitado não sai daqui.'
              : 'Busca pelas palavras e pelo significado. A busca não usa IA generativa: só o texto digitado vai ao Gemini, para virar um vetor.'}
        </p>
      )}
    </div>
  )
}
