/** Splits a written summary into sentences: a full stop, question or exclamation mark followed by a capital starts a new one. */
export function sentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/)
    .filter(Boolean)
}
