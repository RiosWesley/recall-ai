// A media message has no stable text: the same photo is "<Mídia oculta>" in an export without media,
// "IMG-...jpg (arquivo anexado)" in one with media, and the caption (or the placeholder) when it came
// through the WhatsApp connection. Its identity hash differs each time, so an export's media message
// that found no identity match is paired here with a stored media message of the same minute and
// sender instead of being inserted again. Pure.

export interface MediaSlot {
  /** minute and sender: 'YYYY-MM-DDTHH:MM' + participant */
  key: string
  /** media type, when known ('other' and null match anything) */
  type: string | null
}

const compatible = (a: string | null, b: string | null) => !a || !b || a === 'other' || b === 'other' || a === b

/**
 * Pairs incoming media messages (by their index in the export) with stored ones (by id), in order
 * inside each minute and sender, each stored message used once. Unpaired incoming messages are new.
 */
export function pairMedia(incoming: (MediaSlot & { index: number })[], stored: (MediaSlot & { id: number })[]): Map<number, number> {
  const free = Map.groupBy(stored, (s) => s.key)
  const out = new Map<number, number>()
  for (const m of incoming) {
    const list = free.get(m.key)
    const at = list?.findIndex((s) => compatible(s.type, m.type)) ?? -1
    if (at < 0) continue
    out.set(m.index, list![at].id)
    list!.splice(at, 1)
  }
  return out
}
