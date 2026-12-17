import { personById } from '../../data/directory'
import { plural } from '../../lib/format'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import { SheetSection } from '../Pessoas/sheet/SheetSection'
import './MomentPeople.css'

/** Who was part of it. Each orb opens the person (and flies into their sheet). */
export function MomentPeople({ personIds }: { personIds: string[] }) {
  return (
    <SheetSection title="Quem estava">
      <ul className="mpeople sheet-card">
        {personIds.map((id) => {
          const p = personById.get(id)
          if (!p) return null
          return (
            <li key={id}>
              <button
                type="button"
                className="mpeople__person sheet-row"
                onClick={(e) => {
                  setMorphOrigin(id, e.currentTarget.querySelector('.orb'))
                  navigate(`/pessoas/${id}`)
                }}
              >
                <PersonOrb personId={id} size={36} interactive />
                <span className="mpeople__text">
                  <span className="mpeople__name">{p.name}</span>
                  <span className="mpeople__rel">{plural(p.messages, 'mensagem', 'mensagens')}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </SheetSection>
  )
}
