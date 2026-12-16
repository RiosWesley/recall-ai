import { chats, useDirectory } from '../../data/directory'
import { NotReady } from '../../shell/NotReady'
import { InicioEmpty } from './InicioEmpty'

/** Memories need summaries and events (a later milestone); until then, point to what works. */
export function InicioScreen() {
  useDirectory()
  if (!chats.length) return <InicioEmpty />
  return (
    <NotReady
      title="Início"
      lead="As memórias aparecem aqui quando resumos e acontecimentos das suas conversas estiverem prontos. Por enquanto, você já pode buscar, perguntar e ler as conversas."
      actions={[
        { label: 'Buscar', to: '/buscar' },
        { label: 'Perguntar', to: '/perguntar' },
        { label: 'Conversas', to: '/conversas' },
      ]}
    />
  )
}
