import { useEffect, useRef } from 'react'
import { chats, today, useDirectory } from '../../../data/directory'
import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'
import './YieldTiles.css'

const nf = new Intl.NumberFormat('pt-BR')

interface Tile {
  n: number
  label: string
  where: string
  to: string
}

/** What the work has stored so far, each count opening the screen where it lives. Hidden until something is. */
export function YieldTiles() {
  const version = useDirectory()
  const home = useIpc('home:get', [today], ['data:changed'])
  // the people texts come from finished work too: read again whenever the directory did
  const { reload } = home
  const seen = useRef(version)
  useEffect(() => {
    if (seen.current !== version) reload()
    seen.current = version
  }, [version, reload])
  const about = home.data?.about.length ?? 0
  const sum = (k: 'events' | 'facts' | 'summaries') => chats.reduce((n, c) => n + c.derived[k], 0)
  const months = chats.reduce((n, c) => n + c.monthly.length, 0)
  const summaries = sum('summaries')
  const tiles: Tile[] = [
    { n: sum('events'), label: 'momentos', where: 'Na linha do tempo', to: '/linha-do-tempo' },
    { n: sum('facts'), label: 'fatos', where: 'Nas fichas das pessoas', to: '/pessoas' },
    { n: summaries, label: 'resumos', where: `De ${nf.format(months)} meses de conversa`, to: '/conversas' },
    { n: about, label: about === 1 ? 'perfil' : 'perfis', where: 'Textos sobre quem é cada pessoa', to: '/pessoas' },
  ]
  if (tiles.every((t) => t.n === 0)) return null

  return (
    <section className="prc-yield" aria-labelledby="prc-yield-title">
      <h2 id="prc-yield-title" className="prc-yield__title">
        Guardado até agora
      </h2>
      <ul className="prc-yield__tiles">
        {tiles.map((t) => (
          <li key={t.label}>
            <a
              className="prc-yield__tile"
              href={`#${t.to}`}
              onClick={(e) => {
                e.preventDefault()
                navigate(t.to)
              }}
            >
              <span className="prc-yield__n rk-num">
                {nf.format(t.n)} <span>{t.label}</span>
              </span>
              <span className="prc-yield__where">{t.where}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
