import { useRef, useState, type DragEvent } from 'react'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import './DropZone.css'

interface Props {
  /** mock: the flow does not read the files, it moves to the next step */
  onFiles: (names: string[]) => void
}

/** The screen's focal point: an empty glass to choose files with; the whole card accepts a drop. */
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
        {/* an empty glass waiting to be filled; a file dragged over it starts the pour */}
        <LiquidOrb size={168} level={over ? 0.34 : 0.1} family="noir" running={over} tracking />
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
