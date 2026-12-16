export type SectionId = 'ia' | 'privacidade' | 'voce' | 'indices' | 'aparencia' | 'atalhos' | 'sobre'

export const sections: { id: SectionId; label: string }[] = [
  { id: 'ia', label: 'Motor de IA' },
  { id: 'privacidade', label: 'Privacidade e dados' },
  { id: 'voce', label: 'Você' },
  { id: 'indices', label: 'Índices' },
  { id: 'aparencia', label: 'Aparência' },
  { id: 'atalhos', label: 'Atalhos de teclado' },
  { id: 'sobre', label: 'Sobre' },
]

export const parseSection = (raw?: string): SectionId => (sections.some((s) => s.id === raw) ? (raw as SectionId) : 'ia')
