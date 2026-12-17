import { useRef } from 'react'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import { familyOf, photoOf } from '../../../components/PersonOrb/PersonOrb'
import type { ChatInfo } from '../model/chats'
import { useArriveAtCentre } from './opening'
import './ReaderOpening.css'

/** While a conversation loads: its person's glass in the middle of the screen, filling with their colour. */
export function ReaderOpening({ info }: { info: ChatInfo }) {
  const orb = useRef<HTMLSpanElement>(null)
  useArriveAtCentre(info.chat.id, orb)
  const lead = info.people[0]
  return (
    <div className="ropening" role="status">
      <span className="ropening__orb" ref={orb}>
        <LiquidOrb size={176} level={0.9} family={lead ? familyOf(lead) : 'noir'} photo={lead ? photoOf(lead) : null} running pour />
      </span>
      <p className="ropening__label">Abrindo {info.chat.name}</p>
    </div>
  )
}
