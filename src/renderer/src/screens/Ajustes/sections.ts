import type { Family } from '../../components/Orb/families'

export type SectionId = 'ia' | 'whatsapp' | 'aparencia' | 'atalhos' | 'dados' | 'sobre'

/** Each section has its own orb, in the nav and over the section, so the two read as one place. */
export const sections: { id: SectionId; label: string; hint: string; family: Family }[] = [
  { id: 'ia', label: 'Motor de IA', hint: 'Chave, gastos e o que sai daqui', family: 'fjord' },
  { id: 'whatsapp', label: 'WhatsApp', hint: 'Manter as conversas em dia', family: 'matcha' },
  { id: 'aparencia', label: 'Aparência', hint: 'Tema, movimento e fotos', family: 'amber' },
  { id: 'atalhos', label: 'Atalhos de teclado', hint: 'Ctrl K busca de qualquer tela', family: 'noir' },
  { id: 'dados', label: 'Dados', hint: 'Onde ficam, tamanho e apagar', family: 'clay' },
  { id: 'sobre', label: 'Sobre', hint: 'Versão, dados e licenças', family: 'champagne' },
]

export const sectionOf = (id: SectionId) => sections.find((s) => s.id === id)!

export const parseSection = (raw?: string): SectionId => (sections.some((s) => s.id === raw) ? (raw as SectionId) : 'ia')
