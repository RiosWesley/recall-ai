import type { ImportPreview, UiImportReport } from '../../../../../shared/api.ts'

export type Step = 'inicio' | 'detectado' | 'quem-e-voce' | 'guardando' | 'concluido'

/** One chosen file as it moves through the flow. */
export interface Item {
  path: string
  name: string
  preview?: ImportPreview
  /** could not be read at all */
  error?: string
  /** 'new' or the id of the chat to merge into */
  target: 'new' | number
  /** participant who is the user; null = none of them; undefined = not answered yet */
  self?: string | null
  report?: UiImportReport
  saveError?: string
}

export const readable = (items: Item[]) => items.filter((i) => i.preview && i.preview.messageCount > 0)

export const TRAIL: { id: Step; label: string }[] = [
  { id: 'detectado', label: 'Arquivos' },
  { id: 'quem-e-voce', label: 'Quem é você' },
  { id: 'guardando', label: 'Guardar' },
  { id: 'concluido', label: 'Pronto' },
]
