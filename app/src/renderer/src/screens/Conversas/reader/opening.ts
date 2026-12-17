// Opening a conversation is one orb's trip: from its row in the list to the middle of the screen,
// where it fills while the messages load, then on to its place in the reader's header.
import { useLayoutEffect, type RefObject } from 'react'
import { EASE_OUT, flight, setMorphOrigin, takeMorphOrigin } from '../../../lib/flip'

const fromList = (chatId: string) => `chat-list-${chatId}`
const fromCentre = (chatId: string) => `chat-centre-${chatId}`

/** Call on the click that opens a chat, with the row that was clicked. */
export const leaveList = (chatId: string, row: Element) => setMorphOrigin(fromList(chatId), row.querySelector('.orb'))

/** The loading orb arrives from the row, and leaves its own place behind for the header to pick up. */
export function useArriveAtCentre(chatId: string, orb: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = orb.current
    if (!el) return
    const origin = takeMorphOrigin(fromList(chatId))
    setMorphOrigin(fromCentre(chatId), el)
    if (origin) flight(el, origin, el.getBoundingClientRect(), 380)
  }, [chatId, orb])
}

/** The header's first orb lands from wherever the loading orb was. */
export function useLandInHeader(chatId: string, header: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = header.current?.querySelector<HTMLElement>('.pstack .orb')
    const origin = takeMorphOrigin(fromCentre(chatId))
    // leaves at once and settles slowly: the small orb is only stretched large for an instant
    if (el && origin) flight(el, origin, el.getBoundingClientRect(), 460, EASE_OUT)
  }, [chatId, header])
}
