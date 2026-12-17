import type { UiPerson } from '../../../../shared/api.ts'
import { plural } from '../../lib/format'
import { HomeCapsule, OrbStack } from './HomeCapsule'

/** One decision waiting for the user: two names that may be the same person. Opens Pessoas, where it is decided. */
export function PendingMerge({ a, b, more }: { a: UiPerson; b: UiPerson; more: number }) {
  return (
    <HomeCapsule
      label="Para revisar"
      note={more > 0 ? `e mais ${plural(more, 'sugestão', 'sugestões')}` : undefined}
      main="Pode ser a mesma pessoa"
      lead={<OrbStack ids={[a.id, b.id]} />}
      to={`pessoas/${a.id}`}
    />
  )
}
