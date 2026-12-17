import { recall } from '../../../data/bridge'
import { navigate } from '../../../router/useHashRoute'

/** Opens the first-run flow again from its start: choosing the mode, the key and the downloads. */
export function ReopenOnboarding() {
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await recall.invoke('onboarding:save', { status: 'pendente', step: 'boas-vindas' })
        navigate('/boas-vindas')
      }}
    >
      Ver a apresentação do começo
    </button>
  )
}
