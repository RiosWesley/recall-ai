import type { ComponentType } from 'react'
import { useHashRoute } from '../../router/useHashRoute'
import { ScreenFrame } from './kit/ScreenFrame'
import { SettingsNav } from './parts/SettingsNav'
import { parseSection, type SectionId } from './sections'
import { IaSection } from './ia/IaSection'
import { AtalhosSection } from './atalhos/AtalhosSection'
import { AparenciaSection } from './aparencia/AparenciaSection'
import { SobreSection } from './sobre/SobreSection'
import { WhatsappSection } from './whatsapp/WhatsappSection'
import { DadosSection } from './dados/DadosSection'

const bodies: Record<SectionId, ComponentType> = {
  ia: IaSection,
  whatsapp: WhatsappSection,
  aparencia: AparenciaSection,
  atalhos: AtalhosSection,
  dados: DadosSection,
  sobre: SobreSection,
}

/**
 * Ajustes. Route: #/ajustes/<secao>. Settings apply as they change, with a quiet
 * note; only destructive actions and sending data to the cloud ask first.
 */
export function AjustesScreen() {
  const section = parseSection(useHashRoute().segments[1])
  const Body = bodies[section]
  return (
    <ScreenFrame title="Ajustes" aside={<SettingsNav active={section} />} stageKey={section} stageLabel="Ajustes da seção" wide>
      <Body />
    </ScreenFrame>
  )
}
