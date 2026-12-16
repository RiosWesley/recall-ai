import type { ComponentType } from 'react'
import { useHashRoute } from '../../router/useHashRoute'
import { ScreenFrame } from './kit/ScreenFrame'
import { SettingsNav } from './parts/SettingsNav'
import { parseSection, type SectionId } from './sections'
import { IaSection } from './ia/IaSection'
import { PrivacidadeSection } from './privacidade/PrivacidadeSection'
import { VoceSection } from './voce/VoceSection'
import { IndicesSection } from './indices/IndicesSection'
import { AparenciaSection } from './aparencia/AparenciaSection'
import { AtalhosSection } from './atalhos/AtalhosSection'
import { SobreSection } from './sobre/SobreSection'

const bodies: Record<SectionId, ComponentType> = {
  ia: IaSection,
  privacidade: PrivacidadeSection,
  voce: VoceSection,
  indices: IndicesSection,
  aparencia: AparenciaSection,
  atalhos: AtalhosSection,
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
    <ScreenFrame title="Ajustes" aside={<SettingsNav active={section} />} stageKey={section} stageLabel="Ajustes da seção">
      <Body />
    </ScreenFrame>
  )
}
