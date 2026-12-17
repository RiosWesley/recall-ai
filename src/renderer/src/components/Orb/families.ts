
/** Tonal families defined in tokens.css as --fam-<name>-1..4 (tint, soft, deep, shadow). */
export type Family = 'bordeaux' | 'iris' | 'pine' | 'clay' | 'fjord' | 'champagne' | 'amber' | 'matcha' | 'noir'


/** The user is always Champagne Slate. */
export const USER_FAMILY: Family = 'champagne'
/** Memories take the family of their main person; topics/system states use these. */
export const TOPIC_FAMILIES: Family[] = ['amber', 'matcha', 'noir']

/** CSS colour for tone 1-4 of a family. */
export const tone = (f: Family, n: 1 | 2 | 3 | 4) => `var(--fam-${f}-${n})`
