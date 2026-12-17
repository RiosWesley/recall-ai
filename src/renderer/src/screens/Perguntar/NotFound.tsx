import { Icon } from '../../components/Icon/Icon'
import './NotFound.css'

/** The refusal: says plainly that nothing was found, invents nothing, and points somewhere useful. */
export function NotFound({ terms }: { terms: string[] }) {
  const q = terms.join(' ')
  const suggestions = [
    ...(q ? [{ label: `Buscar “${q}”`, href: `#/buscar?q=${encodeURIComponent(q)}` }] : []),
    { label: 'Importar outra conversa', href: '#/importar' },
  ]
  return (
    <div className="notfound">
      <p className="notfound__lead">Não encontrei nada sobre isso nas suas conversas.</p>
      <ul className="notfound__try">
        {suggestions.map((s) => (
          <li key={s.href}>
            <a href={s.href} className="notfound__link">
              {s.label}
              <Icon name="chevronRight" size={16} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
