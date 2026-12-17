import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { StepFoot } from './StepFoot'

/** One screen on what Recall is and what stays on this computer. */
export function WelcomeStep({ onNext }: { onNext: () => void }) {
  return (
    <div className="ob-step ob-welcome">
      <div className="ob-welcome__hero">
        <Orb size={176} glow={tone('champagne', 2)} tracking>
          <SignatureFill seed="primeiro-uso" family="champagne" kind="memory" />
        </Orb>
        <div className="ob-welcome__text">
          <h2 className="ob-title">Suas conversas do WhatsApp, lembradas</h2>
          <p className="ob-lead">Busque, pergunte e veja quem disse o quê. Tudo fica neste computador.</p>
        </div>
      </div>
      <StepFoot onNext={onNext} nextLabel="Começar" />
    </div>
  )
}
