import type { CSSProperties } from 'react'
import { Glyph, type GlyphName } from '../kit/Glyph'
import './EngineChoice.css'

export type Engine = 'local' | 'servidor' | 'nuvem'

// only the cloud card needs a line: it is the one choice that sends text out
const options: { id: Engine; icon: GlyphName; title: string; body?: string; tag?: string }[] = [
  { id: 'local', icon: 'chip', title: 'Neste computador', tag: 'Padrão' },
  { id: 'servidor', icon: 'server', title: 'Ollama ou LM Studio' },
  { id: 'nuvem', icon: 'cloud', title: 'Nuvem, com sua chave', body: 'Algum texto sai daqui' },
]

/** Three engines as one native radio group drawn as cards; the chosen one lifts and the frame glides to it. */
export function EngineChoice({ value, onChange }: { value: Engine; onChange: (e: Engine) => void }) {
  return (
    <fieldset className="aj-engines" style={{ '--i': options.findIndex((o) => o.id === value) } as CSSProperties}>
      <legend className="visually-hidden">Onde a IA roda</legend>
      {/* one frame for the choice, gliding to the card you pick */}
      <span className="aj-engines__frame" aria-hidden />
      {options.map((o) => (
        <label key={o.id} className={`aj-engine ${value === o.id ? 'is-on' : ''}`}>
          <input type="radio" name="aj-engine" value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
          <span className="aj-engine__top">
            <span className="aj-engine__icon" aria-hidden>
              <Glyph name={o.icon} />
            </span>
            {o.tag && <span className="aj-engine__tag">{o.tag}</span>}
            <span className="aj-engine__radio" aria-hidden />
          </span>
          <span className="aj-engine__title">{o.title}</span>
          {o.body && <span className="aj-engine__body">{o.body}</span>}
        </label>
      ))}
    </fieldset>
  )
}
