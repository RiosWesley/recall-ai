import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { StepFoot } from './StepFoot'

const CAN = [
  ['Buscar', 'por palavras e pelo sentido, em todas as conversas de uma vez'],
  ['Perguntar', 'e ver as mensagens que provam cada frase da resposta'],
  ['Lembrar', 'pessoas, fatos e o que aconteceu, numa linha do tempo'],
]

/** One screen on what Recall is and what stays on this computer. */
export function WelcomeStep({ onNext }: { onNext: () => void }) {
  return (
    <div className="ob-step ob-welcome">
      <div className="ob-welcome__hero">
        <Orb size={176} glow={tone('champagne', 2)} tracking>
          <SignatureFill seed="primeiro-uso" family="champagne" kind="memory" />
        </Orb>
        <div className="ob-welcome__text">
          <h2 className="ob-title">Suas conversas do WhatsApp viram uma memória sua</h2>
          <p className="ob-lead">O Recall lê as conversas que você exporta do celular, ou que mantém em dia pelo WhatsApp, e guarda tudo para você achar depois.</p>
        </div>
      </div>
      <ul className="ob-can">
        {CAN.map(([verb, rest]) => (
          <li key={verb}>
            <b>{verb}</b> {rest}
          </li>
        ))}
      </ul>
      <p className="ob-private">
        Tudo fica guardado neste computador. Só sai daqui o que o jeito de rodar a IA, escolhido no próximo passo, precisa mandar; cada opção diz o que é.
      </p>
      <StepFoot onNext={onNext} nextLabel="Começar" />
    </div>
  )
}
