import { LiquidOrb } from '../../components/Orb/LiquidOrb'
import './AskVessel.css'

const BOX = { w: 600, h: 540 }
const C = { x: 300, y: 270, r: 170 }

/** An empty glass waiting for a question; the answer's sources fill it on the next screen. */
export function AskVessel() {
  return (
    <div className="avessel" aria-hidden>
      <div className="avessel__box" style={{ width: BOX.w, height: BOX.h }}>
        <span className="avessel__glass" style={{ left: C.x, top: C.y }}>
          <LiquidOrb size={C.r * 2} level={0.06} family="noir" running={false} tracking />
        </span>
      </div>
    </div>
  )
}
