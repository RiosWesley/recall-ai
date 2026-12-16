import { NotReady } from '../../shell/NotReady'

export function PessoasScreen() {
  return (
    <NotReady
      title="Pessoas"
      lead="Cada participante já aparece na sua conversa. Juntar a mesma pessoa de conversas diferentes, sempre com a sua confirmação, vem numa próxima etapa."
      actions={[{ label: 'Ver conversas', to: '/conversas' }]}
    />
  )
}
