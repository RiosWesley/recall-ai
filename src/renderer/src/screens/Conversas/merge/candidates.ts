import type { Chat } from '../../../data/directory'
import { norm } from '../model/format'

const words = (s: string) => new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2))

/**
 * The chats `from` could be one conversation with: same kind only, the likeliest first (people in
 * common, then words of the name in common, then size). A first pick is offered only with some signal.
 */
export function mergeCandidates(from: Chat, all: Chat[]): { list: Chat[]; likely: Chat | null } {
  const people = new Set(from.participants.filter((p) => !p.isSelf).map((p) => norm(p.name)))
  const name = words(from.name)
  const score = (c: Chat) =>
    2 * c.participants.filter((p) => !p.isSelf && people.has(norm(p.name))).length + [...words(c.name)].filter((w) => name.has(w)).length
  const list = all.filter((c) => c.id !== from.id && c.kind === from.kind).sort((a, b) => score(b) - score(a) || b.messageCount - a.messageCount)
  return { list, likely: list[0] && score(list[0]) > 0 ? list[0] : null }
}
