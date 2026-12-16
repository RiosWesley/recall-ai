// Shapes that cross the IPC boundary. Ids are strings on this side.
import type { ImportPreview, ImportTarget } from '../core/import/importer.ts'
import type { UnparsedLine } from '../core/import/parse.ts'
import type { JobKind, JobStatus } from '../core/jobs/queue.ts'
import type { Semantic, Via } from '../core/search/search.ts'
import type { UsageSummary, UsageLine, UsageDay } from '../core/ai/usage.ts'
import type { Purpose } from '../core/ai/engine.ts'

export type { ImportPreview, ImportTarget, UnparsedLine, JobKind, JobStatus, Semantic, Via, UsageSummary, UsageLine, UsageDay, Purpose }

export interface UiMessage {
  id: string
  chatId: string
  /** participant id ('p12'), or 'sistema' for system lines */
  senderId: string
  /** 'YYYY-MM-DDTHH:MM:SS' wall-clock time as exported */
  at: string
  text: string
  kind: 'text' | 'media' | 'system' | 'deleted'
  mediaType: string | null
}

export interface UiParticipant {
  id: string
  chatId: string
  name: string
  isSelf: boolean
  messages: number
}

export interface UiChat {
  id: string
  name: string
  kind: 'grupo' | 'direta'
  participants: UiParticipant[]
  messageCount: number
  firstAt: string | null
  lastAt: string | null
  /** messages per month, 'YYYY-MM' */
  monthly: { month: string; count: number }[]
  lastImport: { fileName: string; at: string } | null
  /** search index state */
  indexed: boolean
}

export interface UiImportRun {
  id: number
  chatId: string
  chatName: string
  fileName: string
  importedAt: string
  total: number
  added: number
  alreadyPresent: number
  mediaFiles: number
  unparsed: UnparsedLine[]
}

export interface UiImportReport extends UiImportRun {
  participants: { name: string; added: number }[]
}

export interface UiJob {
  id: number
  kind: JobKind
  chatId: string | null
  chatName: string
  status: JobStatus
  progress: number
  done: number
  total: number
  attempts: number
  error: string | null
  updatedAt: string
}

export interface EngineStatus {
  configured: boolean
  /** where the key comes from */
  source: 'ambiente' | 'ajustes' | null
  /** Electron safeStorage works on this machine */
  canStoreKey: boolean
  models: { answer: string; enrich: string; embed: string; embedDims: number }
}

export interface Overview {
  chats: number
  messages: number
  participants: number
  selfName: string | null
  /** 'YYYY-MM-DD' local date */
  today: string
  engine: EngineStatus
}

export interface UiFilters {
  /** participant id */
  pessoa?: string
  conversa?: string
  /** YYYY-MM-DD, inclusive */
  de?: string
  ate?: string
  enviou?: 'voce' | 'outros'
}

export interface UiPassage {
  key: string
  chatId: string
  messageIds: string[]
  hits: { id: string; via: Via }[]
  score: number
  at: string
}

export interface UiSearchResult {
  terms: string[]
  /** filters read from the typed text ("em 2024", "eu disse") */
  readFilters: UiFilters
  passages: UiPassage[]
  /** every message the passages mention */
  messages: UiMessage[]
  hitCount: number
  byVia: Record<Via, number>
  unfiltered: number
  semantic: Semantic
}

export interface UiSegment {
  text: string
  cites: string[]
}

export type UiAnswer =
  | { kind: 'resposta'; segments: UiSegment[] }
  | { kind: 'contagem'; term: string; messageIds: string[] }
  | { kind: 'proximas'; messageIds: string[]; reason: 'sem-chave' | 'sem-resposta' | 'erro'; detail?: string }
  | { kind: 'nao-encontrei'; terms: string[] }

export type UiAskEvent =
  | { type: 'phase'; phase: 'lendo' | 'escrevendo' }
  | { type: 'sources'; messages: UiMessage[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; answer: UiAnswer; messages: UiMessage[] }
  | { type: 'error'; message: string }

/** What enrichment produced for one chat; every item cites its messages. */
export interface UiDerived {
  summaries: { period: string; text: string; messageIds: string[] }[]
  facts: { id: string; participantId: string | null; text: string; messageIds: string[] }[]
  events: { id: string; date: string; title: string; summary: string; messageIds: string[] }[]
}

export type JobAction = 'pausar' | 'retomar' | 'tentar'

export interface Api {
  'app:overview'(): Overview
  'import:pick'(): string[]
  'import:preview'(path: string): ImportPreview
  'import:commit'(path: string, target: ImportTarget): UiImportReport
  'import:history'(): UiImportRun[]
  'chats:list'(): UiChat[]
  'chats:messages'(chatId: string): UiMessage[]
  'chats:derived'(chatId: string): UiDerived
  'messages:get'(ids: string[]): UiMessage[]
  search(req: { query: string; filters: UiFilters; order: 'relevancia' | 'data' }): UiSearchResult
  'ask:start'(question: string, filters: UiFilters): string
  'jobs:list'(): UiJob[]
  'jobs:act'(id: number | 'todos', action: JobAction): void
  'engine:status'(): EngineStatus
  'engine:setKey'(key: string): EngineStatus
  'engine:clearKey'(): EngineStatus
  'engine:test'(): { ok: boolean; message: string }
  /** spend per kind of work: this local calendar month, or everything recorded */
  'engine:usage'(period: 'mes' | 'tudo'): UsageSummary
  'window:act'(action: 'minimize' | 'maximize' | 'close'): void
  /** marks messages as right answers to a question, for measuring search (eval/real.ts); returns the case id */
  'evalCases:add'(question: string, messageIds: string[]): number
  'evalCases:list'(): UiEvalCase[]
  'evalCases:delete'(id: number): void
}

export interface UiEvalCase {
  id: number
  question: string
  createdOn: string
  /** right messages marked */
  targets: number
  /** of those, how many are in the database now */
  found: number
}

export interface PushEvents {
  'jobs:changed': null
  'data:changed': null
  'ask:event': { askId: string; event: UiAskEvent }
}
