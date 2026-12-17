import { personById } from '../../data/directory'
import { Orb, type OrbProps } from '../Orb/Orb'
import { PhotoFill } from '../Orb/PhotoFill'
import { tone, USER_FAMILY, type Family } from '../Orb/families'

/** Family for a person: Champagne for the user, otherwise their chat's family. */
export function familyOf(personId: string): Family {
  const p = personById.get(personId)
  if (!p) return 'noir'
  return p.isUser ? USER_FAMILY : p.family
}

/** A participant's own photo, else the photo of the person they were joined into. */
export function photoOf(id: string): string | null {
  const p = personById.get(id)
  return p?.photo ?? (p && p.personId !== id ? personById.get(p.personId)?.photo : null) ?? null
}

interface Props extends Omit<OrbProps, 'children' | 'glow'> {
  personId: string
  /** a photo address that overrides the directory's (e.g. a person not in any chat list yet) */
  photo?: string | null
}

/** A person rendered as glass: their profile photo when the WhatsApp connection saved one, else their silk. */
export function PersonOrb({ personId, photo, ...rest }: Props) {
  const family = familyOf(personId)
  return (
    <Orb glow={tone(family, 2)} {...rest}>
      <PhotoFill src={photo ?? photoOf(personId)} seed={personId} family={family} />
    </Orb>
  )
}
