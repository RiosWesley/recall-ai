import type { ComponentType } from 'react'
import { InicioScreen } from '../screens/Inicio/InicioScreen'
import { BuscarScreen } from '../screens/Buscar/BuscarScreen'
import { PerguntarScreen } from '../screens/Perguntar/PerguntarScreen'
import { PessoasScreen } from '../screens/Pessoas/PessoasScreen'
import { ConversasScreen } from '../screens/Conversas/ConversasScreen'
import { LinhaDoTempoScreen } from '../screens/LinhaDoTempo/LinhaDoTempoScreen'
import { ImportarScreen } from '../screens/Importar/ImportarScreen'
import { ProcessamentoScreen } from '../screens/Processamento/ProcessamentoScreen'
import { AjustesScreen } from '../screens/Ajustes/AjustesScreen'
import { GaleriaScreen } from '../screens/Galeria/GaleriaScreen'

export interface Destination {
  path: string
  label: string
  Screen: ComponentType
}

/** Nav order. Importar is the "+" bead in the middle of the bar, not a text item. */
export const destinations: Destination[] = [
  { path: 'inicio', label: 'Início', Screen: InicioScreen },
  { path: 'buscar', label: 'Buscar', Screen: BuscarScreen },
  { path: 'perguntar', label: 'Perguntar', Screen: PerguntarScreen },
  { path: 'pessoas', label: 'Pessoas', Screen: PessoasScreen },
  { path: 'importar', label: 'Importar', Screen: ImportarScreen },
  { path: 'conversas', label: 'Conversas', Screen: ConversasScreen },
  { path: 'linha-do-tempo', label: 'Linha do tempo', Screen: LinhaDoTempoScreen },
  { path: 'processamento', label: 'Processamento', Screen: ProcessamentoScreen },
  { path: 'ajustes', label: 'Ajustes', Screen: AjustesScreen },
]

/** Routes outside the nav (test benches). */
export const hiddenRoutes: Destination[] = [{ path: 'galeria', label: 'Galeria de orbes', Screen: GaleriaScreen }]

export const DEFAULT_PATH = 'inicio'
