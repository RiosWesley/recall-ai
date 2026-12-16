import { personById } from '../../fixtures/index.ts'
import { Orb, type OrbProps } from '../Orb/Orb'
import { SignatureFill } from '../Orb/SignatureFill'
import { circleFamily, tone, USER_FAMILY, type Family } from '../Orb/families'

/** Family for a person: Champagne for the user, otherwise their circle's family. */
export function familyOf(personId: string): Family {
  const p = personById.get(personId)
  if (!p) return 'noir'
  return p.isUser ? USER_FAMILY : circleFamily[p.circle]
}

interface Props extends Omit<OrbProps, 'children' | 'glow'> {
  personId: string
}

/** A person rendered as glass. Replace SignatureFill with an <img> when photos exist. */
export function PersonOrb({ personId, ...rest }: Props) {
  const family = familyOf(personId)
  return (
    <Orb glow={tone(family, 2)} {...rest}>
      <SignatureFill seed={personId} family={family} />
    </Orb>
  )
}
