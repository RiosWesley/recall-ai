import { Orb } from '../../../components/Orb/Orb'
import { SignatureFill } from '../../../components/Orb/SignatureFill'
import { tone } from '../../../components/Orb/families'
import { sectionOf, type SectionId } from '../sections'

/** The orb of a section: the same silk small in the nav and large over the section. */
export function SectionOrb({ id, size, tracking }: { id: SectionId; size: number; tracking?: boolean }) {
  const { family } = sectionOf(id)
  return (
    <Orb size={size} glow={tone(family, 2)} tracking={tracking}>
      <SignatureFill seed={`ajustes-${id}`} family={family} />
    </Orb>
  )
}
