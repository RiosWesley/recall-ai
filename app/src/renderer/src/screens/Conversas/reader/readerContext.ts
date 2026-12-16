import { createContext, useContext } from 'react'
import type { ReaderInfo } from '../model/chats'

/** The open chat, for rows deep in the stream that need what was derived from a message. */
export const ReaderContext = createContext<ReaderInfo | null>(null)
export const useReader = () => useContext(ReaderContext)!
