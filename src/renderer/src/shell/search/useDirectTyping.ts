import { useEffect, type RefObject } from 'react'

/** A text control, or a widget that takes keys itself: typing there is its own. */
const TAKES_KEYS = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"], [role="listbox"]'

/**
 * Ctrl+K, or simply typing a letter where no field has the focus, puts the text in the search field.
 * A screen with a field of its own for this (Buscar) marks it `data-direct-typing`, and that one wins.
 * Focus moves during keydown, so the key itself lands in the field.
 */
export function useDirectTyping(field: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const target = () => document.querySelector<HTMLInputElement>('[data-direct-typing]') ?? field.current
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const el = target()
        el?.focus()
        el?.select()
        return
      }
      // a printable character, no shortcut, nothing open that owns the keyboard
      // '/' is the screens' own "search here" key (Buscar, a chat)
      if (e.key.length !== 1 || e.key === ' ' || e.key === '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest?.(TAKES_KEYS) || document.querySelector('dialog[open]')) return
      target()?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [field])
}
