import { NotReady } from '../../shell/NotReady'

export function LinhaDoTempoScreen() {
  return (
    <NotReady
      title="Linha do tempo"
      lead="Os acontecimentos com data que o processamento encontra nas conversas vão formar a linha do tempo numa próxima etapa."
      actions={[{ label: 'Ver processamento', to: '/processamento' }]}
    />
  )
}
