import type { ComponentType } from 'react'
import type { IconName } from '../components/Icon/Icon'
import { InicioScreen } from '../screens/Inicio/InicioScreen'
import { BuscarScreen } from '../screens/Buscar/BuscarScreen'
import { PerguntarScreen } from '../screens/Perguntar/PerguntarScreen'
import { PessoasScreen } from '../screens/Pessoas/PessoasScreen'
import { ConversasScreen } from '../screens/Conversas/ConversasScreen'
import { LinhaDoTempoScreen } from '../screens/LinhaDoTempo/LinhaDoTempoScreen'
import { ImportarScreen } from '../screens/Importar/ImportarScreen'
import { ProcessamentoScreen } from '../screens/Processamento/ProcessamentoScreen'
import { AjustesScreen } from '../screens/Ajustes/AjustesScreen'

export interface Destination {
  path: string
  label: string
  /** what stands for it when the dock has no room for words */
  icon: IconName
  Screen: ComponentType
}

/** Nav order. Importar is the "+" bead in the middle of the bar, not a text item. */
export const destinations: Destination[] = [
  { path: 'inicio', label: 'Início', icon: 'home', Screen: InicioScreen },
  { path: 'buscar', label: 'Buscar', icon: 'search', Screen: BuscarScreen },
  { path: 'perguntar', label: 'Perguntar', icon: 'ask', Screen: PerguntarScreen },
  { path: 'pessoas', label: 'Pessoas', icon: 'people', Screen: PessoasScreen },
  { path: 'importar', label: 'Importar', icon: 'plus', Screen: ImportarScreen },
  { path: 'conversas', label: 'Conversas', icon: 'chats', Screen: ConversasScreen },
  { path: 'linha-do-tempo', label: 'Linha do tempo', icon: 'timeline', Screen: LinhaDoTempoScreen },
  { path: 'processamento', label: 'Processamento', icon: 'layers', Screen: ProcessamentoScreen },
  { path: 'ajustes', label: 'Ajustes', icon: 'sliders', Screen: AjustesScreen },
]

/** Routes outside the nav. */
export const hiddenRoutes: Destination[] = []

export const DEFAULT_PATH = 'inicio'
