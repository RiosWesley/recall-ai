export type SectionId = 'ia' | 'aparencia' | 'atalhos' | 'sobre'

export const sections: { id: SectionId; label: string }[] = [
  { id: 'ia', label: 'Motor de IA' },
  { id: 'aparencia', label: 'Aparência' },
  { id: 'atalhos', label: 'Atalhos de teclado' },
  { id: 'sobre', label: 'Sobre' },
]

export const parseSection = (raw?: string): SectionId => (sections.some((s) => s.id === raw) ? (raw as SectionId) : 'ia')
