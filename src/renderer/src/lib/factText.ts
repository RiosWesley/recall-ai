// How a stored fact reads on screen (docs/fatos-e-bios.md). Facts are stored in the third person,
// opening with the name of whom they are about; where that person is already named around the
// list (their sheet, a row with their name), the name is left out: "Trabalha na Tux como designer."

const flat = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Words that, right after a name, mean the sentence is about more than that person. */
const JOINERS = new Set(['e', 'ou', 'com', 'de', 'da', 'do', 'dos', 'das'])

const capital = (s: string) => s.replace(/^(\P{L}*)(\p{Ll})/u, (_, lead: string, c: string) => lead + c.toUpperCase())

/** The fact as shown; `person` is the name already shown next to it, if any. */
export function factText(text: string, person?: string): string {
  const t = text.trim()
  if (!person?.trim()) return capital(t)
  const words = t.split(' ')
  const name = flat(person.trim()).split(/\s+/)
  // the full name first, then the first name alone
  for (const n of [name, name.slice(0, 1)]) {
    if (flat(words.slice(0, n.length).join(' ')) !== n.join(' ')) continue
    const rest = words.slice(n.length)
    if (rest.length > 1 && /^\p{Ll}/u.test(rest[0]) && !JOINERS.has(rest[0])) return capital(rest.join(' '))
  }
  return capital(t)
}
