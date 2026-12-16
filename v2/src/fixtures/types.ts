// v2 data shape: messages are the source of truth. Everything else (facts,
// events, answers, graph edges) points back to message ids.

export type Circle = 'familia' | 'faculdade' | 'trabalho' | 'corrida' | 'casa'

export interface Person {
  id: string
  name: string
  /** short relation in the user's words, e.g. "Irmão" */
  relation: string
  circle: Circle
  /** phone as it appears in the export, partially masked */
  phone: string
  isUser?: boolean
}

export interface Chat {
  id: string
  name: string
  kind: 'grupo' | 'direta'
  circle: Circle
  memberIds: string[]
  importId: string
}

export interface Message {
  id: string
  chatId: string
  senderId: string
  /** ISO local time, America/Sao_Paulo */
  at: string
  text: string
}

export interface PersonFact {
  id: string
  personId: string
  text: string
  evidenceMessageIds: string[]
}

export interface TimelineEvent {
  id: string
  date: string
  title: string
  summary: string
  personIds: string[]
  messageIds: string[]
}

export interface SavedQuestion {
  id: string
  question: string
  askedAt: string
  answer: string
  /** empty when nothing was found */
  citedMessageIds: string[]
  found: boolean
}

export interface MergeSuggestion {
  id: string
  personIds: [string, string]
  confidence: number
  reasons: string[]
  evidenceMessageIds: string[]
  status: 'pendente' | 'aceita' | 'recusada'
}

export interface ImportRecord {
  id: string
  chatId: string
  fileName: string
  importedAt: string
  messageCount: number
  status: 'concluida' | 'com-avisos'
  warning?: string
}

export interface ProcessingJob {
  id: string
  kind: 'indexar' | 'extrair-fatos' | 'embeddings' | 'reconhecer-pessoas'
  label: string
  chatId?: string
  status: 'em-andamento' | 'na-fila' | 'concluido' | 'pausado'
  progress: number
  startedAt?: string
  etaMinutes?: number
}

export interface Settings {
  engine: { kind: 'local' | 'ollama' | 'api'; model: string; ollamaUrl: string; apiProvider: string; apiKeySet: boolean }
  hardware: { cpu: string; ramGb: number; gpu: string; vramGb: number; diskFreeGb: number }
  privacy: { sendAnalytics: false; storagePath: string; indexSizeMb: number }
  processing: { runWhenIdle: boolean; maxCpuPercent: number }
}

export interface Fixtures {
  userId: string
  people: Person[]
  chats: Chat[]
  messages: Message[]
  facts: PersonFact[]
  timeline: TimelineEvent[]
  questions: SavedQuestion[]
  merges: MergeSuggestion[]
  imports: ImportRecord[]
  jobs: ProcessingJob[]
  settings: Settings
}
