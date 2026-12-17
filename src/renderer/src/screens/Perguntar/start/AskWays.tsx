import './AskWays.css'

// Only what the question reader really does (core/search/query.ts): counting, dates and "I said".
const waysFor = (lastYear: number) => [
  { says: 'Quantas vezes falamos de…', does: 'Conta as mensagens aqui mesmo, sem IA', fill: 'Quantas vezes falamos de ' },
  { says: `…no ano passado, em ${lastYear}, em março de ${lastYear}`, does: 'Procura só nesse período', fill: 'O que conversamos no ano passado sobre ' },
  { says: 'Eu disse, eu falei, eu mandei…', does: 'Procura só nas suas mensagens', fill: 'O que eu disse sobre ' },
]

/** Phrasings the question reader understands; picking one starts the question in the field. */
export function AskWays({ onFill, year }: { onFill: (text: string) => void; /** this year, for the examples */ year: number }) {
  const ways = waysFor(year - 1)
  return (
    <section className="aways" aria-labelledby="aways-title">
      <h2 id="aways-title" className="t-label">
        Jeitos de perguntar
      </h2>
      <ul>
        {ways.map((w) => (
          <li key={w.says}>
            <button type="button" className="aways__row" onClick={() => onFill(w.fill)}>
              <span className="aways__says">{w.says}</span>
              <span className="aways__does">{w.does}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
