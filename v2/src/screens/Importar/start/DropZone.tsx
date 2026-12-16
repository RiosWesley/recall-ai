import { useRef, useState, type DragEvent } from 'react'
import { Orb } from '../../../components/Orb/Orb'
import { Glyph } from '../../Ajustes/kit/Glyph'
import './DropZone.css'

interface Props {
  /** mock: the flow does not read the files, it moves to the next step */
  onFiles: (names: string[]) => void
}

/** The screen's focal point: one glass bead to choose files, the whole card accepts a drop. */
export function DropZone({ onFiles }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const depth = useRef(0)

  const take = (files: FileList | null) => {
    if (files?.length) onFiles([...files].map((f) => f.name))
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    depth.current = 0
    setOver(false)
    take(e.dataTransfer.files)
  }

  return (
    <div
      className={`imp-drop ${over ? 'is-over' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault()
        depth.current += 1
        setOver(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        depth.current -= 1
        if (depth.current <= 0) setOver(false)
      }}
      onDrop={onDrop}
    >
      <svg className="imp-drop__edge" aria-hidden>
        <rect />
      </svg>
      <button type="button" className="imp-drop__bead" onClick={() => input.current?.click()} aria-describedby="imp-drop-hint">
        <Orb size={84} intensity="clear" interactive glow="var(--fam-noir-2)" lens={false}>
          <span className="imp-drop__pearl" />
        </Orb>
        <span className="imp-drop__icon">
          <Glyph name="upload" size={28} />
        </span>
        <span className="visually-hidden">Escolher arquivos</span>
      </button>
      <p className="imp-drop__title">{over ? 'Pode soltar' : 'Solte os arquivos aqui'}</p>
      <p className="imp-drop__hint" id="imp-drop-hint">
        .txt ou .zip, vários de uma vez
      </p>
      <button type="button" className="btn" onClick={() => input.current?.click()}>
        Escolher arquivos
      </button>
      <input ref={input} type="file" accept=".txt,.zip" multiple hidden onChange={(e) => take(e.target.files)} />
    </div>
  )
}
