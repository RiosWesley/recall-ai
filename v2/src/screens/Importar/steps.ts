import { navigate } from '../../router/useHashRoute'

/** Every state of the import flow is a URL: #/importar?passo=<step>. */
export type Step = 'inicio' | 'primeira-vez' | 'detectado' | 'quem-e-voce' | 'pessoas' | 'guardando' | 'concluido' | 'erro'

const known: Step[] = ['inicio', 'primeira-vez', 'detectado', 'quem-e-voce', 'pessoas', 'guardando', 'concluido', 'erro']

export const parseStep = (raw: string | null): Step => (known.includes(raw as Step) ? (raw as Step) : 'inicio')

const isFirst = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').has('primeira')

/** Moves through the flow; a first import (from the first-run screen) keeps its flag. */
export const goStep = (step: Step, first = isFirst()) =>
  navigate(step === 'inicio' ? '/importar' : `/importar?passo=${step}${first && step !== 'primeira-vez' ? '&primeira=1' : ''}`)

/** Steps shown in the trail. "Quem é você" only exists on the very first import. */
export function trailFor(step: Step, firstImport: boolean): { id: Step; label: string }[] {
  const first = firstImport || step === 'quem-e-voce'
  return [
    { id: 'detectado', label: 'Arquivos' },
    ...(first ? [{ id: 'quem-e-voce' as Step, label: 'Quem é você' }] : []),
    { id: 'pessoas', label: 'Pessoas' },
    { id: 'guardando', label: 'Guardar' },
    { id: 'concluido', label: 'Pronto' },
  ]
}
