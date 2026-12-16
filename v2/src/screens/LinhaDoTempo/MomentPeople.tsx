import { personById } from '../../fixtures/index.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import './MomentPeople.css'

/** Who was part of it. Each orb opens the person (and flies into their sheet). */
export function MomentPeople({ personIds }: { personIds: string[] }) {
  return (
    <section className="mpeople" aria-label="Quem estava">
      <ul>
        {personIds.map((id) => {
          const p = personById.get(id)!
          return (
            <li key={id}>
              <button
                type="button"
                className="mpeople__person"
                onClick={(e) => {
                  setMorphOrigin(id, e.currentTarget.querySelector('.orb'))
                  navigate(`/pessoas/${id}`)
                }}
              >
                <PersonOrb personId={id} size={36} interactive />
                <span className="mpeople__text">
                  <span className="mpeople__name">{p.name}</span>
                  <span className="mpeople__rel">{p.relation}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
