// Shapes that cross the IPC boundary. Ids are strings on this side.
import type { ImportPreview, ImportTarget } from '../core/import/importer.ts'
import type { UnparsedLine } from '../core/import/parse.ts'
import type { JobKind, JobStatus } from '../core/jobs/queue.ts'
import type { Semantic, Via } from '../core/search/search.ts'
import type { UsageSummary, UsageLine, UsageDay } from '../core/ai/usage.ts'
import type { Purpose } from '../core/ai/engine.ts'
import type { EngineMode } from '../core/ai/mode.ts'
import type { Backend as LocalBackend } from '../core/ai/local/catalog.ts'
import type { KeyProvider } from './engineModes.ts'
import type { ModeRates } from './estimate.ts'
import type { OnboardingState, OnboardingStep } from '../core/onboarding/state.ts'
import type { WipeOptions } from '../core/wipe/wipe.ts'
import type { DerivedCounts } from '../core/wipe/derived.ts'

export type { ImportPreview, ImportTarget, UnparsedLine, JobKind, JobStatus, Semantic, Via, UsageSummary, UsageLine, UsageDay, Purpose, EngineMode, LocalBackend, OnboardingStep, WipeOptions, DerivedCounts }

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
  /** a media message whose file Recall has (or chose not to keep) */
  media?: UiMedia
}

export interface UiMedia {
  type: 'audio' | 'image' | 'video'
  /** recall-media:// address of the stored file; null when it was not kept */
  url: string | null
  size: number
  /** lido: transcribed or described; pendente: waiting for the media job; falhou: could not be read; grande: over the size limit, not kept */
  status: 'lido' | 'pendente' | 'falhou' | 'grande'
  /** what a model read from it, with the model that did */
  reading: { kind: 'transcricao' | 'descricao'; text: string; model: string } | null
  /** what the person wrote with it, without the file name an export puts in its place */
  caption: string
}

export interface UiParticipant {
  id: string
  chatId: string
  /** the person's name: the one the user gave, else the name as exported */
  name: string
  /** the person this participant is ('h3' when joined or named, else its own 'p12') */
  personId: string
  isSelf: boolean
  messages: number
  /** profile photo saved by the WhatsApp connection (recall-photo:// address), when there is one */
  photo?: string | null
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
  /** what enrichment stored for this chat, counted as chats:derived returns it */
  derived: { facts: number; events: number; summaries: number }
  /** group or contact photo saved by the WhatsApp connection, when there is one */
  photo?: string | null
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

/** A kind of AI work, as Ajustes lists where it runs. */
export type EngineWork = 'resposta' | 'extracao' | 'resumo' | 'perfil' | 'busca' | 'midia'

export interface UiEngineRoute {
  work: EngineWork
  /** 'nuvem' is Google's Gemini; 'openrouter' a model reached through OpenRouter */
  where: 'nuvem' | 'local' | 'openrouter'
  /** stored model id ('gemini-3.8-flash', 'local/gemma-4-e4b') */
  model: string
  /** readable model name */
  label: string
  /** Gemini's Flex tier: half the price, slower */
  flex: boolean
}

export interface EngineStatus {
  mode: EngineMode
  /** the engine of the chosen mode can run now (key and local pieces in place) */
  configured: boolean
  /** what the chosen mode still needs; null when it can run */
  missing: 'chave' | 'motor-local' | 'modelo' | null
  /** the sentence waiting jobs show, when something is missing */
  waiting: string | null
  /** the key the chosen mode needs ('chave' in `missing` means this one); null for local */
  keyFor: KeyProvider | null
  /** each provider's key: set or not, and where it comes from. The key itself never crosses IPC */
  keys: Record<KeyProvider, { has: boolean; source: 'ambiente' | 'ajustes' | null }>
  /** a Gemini key is set (same as keys.gemini.has) */
  hasKey: boolean
  /** where the Gemini key comes from (same as keys.gemini.source) */
  source: 'ambiente' | 'ajustes' | null
  /** Electron safeStorage works on this machine */
  canStoreKey: boolean
  models: { answer: string; extract: string; enrich: string; embed: string; embedDims: number }
  /** where each kind of work runs in the chosen mode */
  routes: UiEngineRoute[]
}

/** A piece of the local engine that can be downloaded: the server ('runtime') or a model file. */
export interface UiLocalPiece {
  id: string
  label: string
  /** download size in bytes */
  size: number
  installed: boolean
  /** the modes that need it */
  neededBy: EngineMode[]
  /** what it does, in a few words */
  role: string
  /** only for reading audio, photos and videos: text work runs without it */
  optional?: boolean
  /** installed by someone else on this computer (an ffmpeg on PATH): it works, but the app does not manage it */
  system?: boolean
}

export interface UiLocalStatus {
  runtime: UiLocalPiece & { backend: LocalBackend | null; suggested: LocalBackend }
  models: UiLocalPiece[]
  /** the NVIDIA card nvidia-smi reports, if any */
  gpu: string | null
  /** free bytes on the disk that holds the local engine */
  freeBytes: number
  /** the chat model loaded on the GPU now */
  loaded: string | null
  /** the download running now */
  task: UiLocalTask | null
}

export interface UiLocalTask {
  /** 'runtime' or a model id */
  target: string
  label: string
  done: number
  total: number
}

/** What Importar and Processamento estimate with (src/shared/estimate.ts). */
export interface UiEstimateBasis {
  rates: Record<EngineMode, ModeRates>
  /** the local media reader is installed; a Gemini key is set */
  media: { reader: boolean; geminiKey: boolean }
  /** media files still to read, by chat id */
  mediaLeft: Record<string, number>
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

/** Ajustes > Aparência; saved in the data folder and applied at once */
export interface Appearance {
  /** 'sistema' follows Windows */
  tema: 'sistema' | 'claro' | 'escuro'
  /** 'sistema' follows the Windows animation setting; 'reduzir' turns movement off whatever Windows says */
  movimento: 'sistema' | 'reduzir'
  /** profile photos inside the orbs; off shows everyone's colour only */
  fotos: boolean
}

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
  /** `words` skips meaning search: instant and free, for the results shown while typing (top search) */
  search(req: { query: string; filters: UiFilters; order: 'relevancia' | 'data'; words?: boolean; limit?: number }): UiSearchResult
  'ask:start'(question: string, filters: UiFilters): string
  'jobs:list'(): UiJob[]
  'jobs:act'(id: number | 'todos', action: JobAction): void
  /** reads a chat again from its messages: summaries, facts, events and then the people texts (uses the AI engine) */
  'chats:reprocess'(chatId: string): void
  'engine:status'(): EngineStatus
  /** saves a provider's key encrypted on this computer */
  'engine:setKey'(provider: KeyProvider, key: string): EngineStatus
  'engine:clearKey'(provider: KeyProvider): EngineStatus
  /** checks a provider's key, or (no provider) every place the chosen mode uses */
  'engine:test'(provider?: KeyProvider): { ok: boolean; message: string }
  /** what the cost and time estimates need: rates per mode (corrected by this computer's use) and media left per chat */
  'engine:estimateBasis'(): UiEstimateBasis
  /** switches the engine; running AI work goes back to the queue and continues on the new one */
  'engine:setMode'(mode: EngineMode): EngineStatus
  /** what of the local engine is on this computer, and the download running now */
  'local:status'(): UiLocalStatus
  /** downloads the server ('runtime') or a model; resolves when done, rejects with a readable error */
  'local:install'(target: string): UiLocalStatus
  /** stops the download running now; what came stays for the next try */
  'local:cancel'(): void
  'local:remove'(target: string): UiLocalStatus
  /** spend per kind of work: this local calendar month, or everything recorded */
  'engine:usage'(period: 'mes' | 'tudo'): UsageSummary
  'window:act'(action: 'minimize' | 'maximize' | 'close'): void
  'appearance:get'(): Appearance
  'appearance:set'(patch: Partial<Appearance>): Appearance
  /** marks messages as right answers to a question, for measuring search (eval/real.ts); returns the case id */
  'evalCases:add'(question: string, messageIds: string[]): number
  'evalCases:list'(): UiEvalCase[]
  'evalCases:delete'(id: number): void
  /** everyone grouped by person; `scoped` counts only inside the period or chat given */
  'people:list'(scope: { since?: string; chatId?: string }): { people: UiPerson[]; suggestions: UiJoinSuggestion[]; mentioned: UiMentioned[] }
  'people:get'(personId: string): UiPersonDetail | null
  /** joins `join` into `keep` after the user confirmed; returns the person id and how to undo it */
  'people:join'(keep: string, join: string): { personId: string; undo: UiJoinUndo }
  'people:undoJoin'(undo: UiJoinUndo): void
  /** takes one chat's participant back out of its person */
  'people:separate'(participantId: string): void
  /** names a person; returns its (possibly new) id */
  'people:name'(personId: string, name: string): string
  'people:dismiss'(pair: [number, number]): void
  'people:undismiss'(pair: [number, number]): void
  'timeline:get'(): UiTimeline
  /** messages per month for one person (what they wrote, plus your direct chats with them) */
  'timeline:monthly'(personId: string): { month: string; count: number }[]
  /** questions asked in Perguntar, newest first, with their saved answers */
  'asked:list'(): UiAsked[]
  /** what Início shows beyond people and the timeline; `today` is 'YYYY-MM-DD' */
  'home:get'(today: string): UiHome
  /** the WhatsApp connection: state, last sync, what is waiting */
  'sync:status'(): UiSyncStatus
  /** conversations WhatsApp reported, chosen ones first */
  'sync:chats'(): UiSyncChat[]
  /** starts pairing; `accepted` says the person read the warning and agreed */
  'sync:connect'(accepted: boolean): UiSyncStatus
  /** stops pairing before the code is read */
  'sync:cancel'(): void
  /** keeps a conversation in sync, or stops */
  'sync:choose'(jid: string, on: boolean): void
  'sync:now'(): void
  /** logs this computer out of WhatsApp and deletes the credentials; messages stay */
  'sync:disconnect'(): void
  /** mentions whose owner is worth a question; with a person id, the ones about them and the mentions that count as them */
  'mentions:list'(personId?: string): UiMentionReview
  /** answers who mentioned names are; returns how to undo it */
  'mentions:decide'(refs: UiMentionRef[], choice: UiMentionChoice): UiMentionUndo
  'mentions:undo'(undo: UiMentionUndo): void
  /** what merging `from` into `into` would do; throws when they cannot be one conversation */
  'chats:mergePlan'(from: string, into: string): UiMergePlan
  /** merges `from` into `into` (it stops existing) and reads `into` again */
  'chats:merge'(from: string, into: string): UiMergePlan
  /** the first-run flow: whether it shows now and where it stopped */
  'onboarding:get'(): UiOnboarding
  /** saves where the flow is (resumes there if the app closes); status 'pendente' reopens it */
  'onboarding:save'(patch: Partial<OnboardingState>): UiOnboarding
  /** what this computer has, for the recommended mode */
  'onboarding:machine'(): UiMachine
  /** where the data lives and how big each part is (Ajustes > Dados) */
  'data:usage'(): UiDataUsage
  /** deletes what the AI generated (messages stay) and queues it again; returns what was removed */
  'data:wipeDerived'(): DerivedCounts
  /** deletes everything and restarts the app in its first run; `confirmation` is the word the person typed */
  'data:wipeAll'(options: WipeOptions, confirmation: string): void
  /** opens the data folder or the local engine's folder in Explorer */
  'data:openFolder'(which: 'dados' | 'modelos'): void
}

/** One mentioned name in one chat. `nameKey` 'n:<key>' with no chat means every chat where it counts as nobody known. */
export interface UiMentionRef {
  chatId?: string
  nameKey: string
}

export interface UiMentionQuestion {
  chatId: string
  nameKey: string
  name: string
  /** varias: more than one person could be it; parte-do-nome: matches part of someone's name; automatica: linked on its own by a first name */
  reason: 'varias' | 'parte-do-nome' | 'automatica'
  /** person ids, most present first */
  candidates: { personId: string; name: string; exact: boolean }[]
  /** who it counts as now */
  linked: string | null
  /** 'nao-sei' when asked before and left open */
  answer: 'nao-sei' | 'outra' | null
  /** facts and events that hang on the answer */
  stake: number
  messageIds: string[]
}

export interface UiMentionLink {
  chatId: string
  nameKey: string
  name: string
  facts: number
  how: 'decidida' | 'automatica'
}

export interface UiMentionReview {
  questions: UiMentionQuestion[]
  links: UiMentionLink[]
  /** the evidence messages the questions cite */
  messages: UiMessage[]
}

export type UiMentionChoice = { kind: 'mesma'; personId: string } | { kind: 'outra'; notPersonIds: string[] } | { kind: 'nao-sei' }

export interface UiMentionUndo {
  rows: { chatId: number; nameKey: string; before: { chatId: number; nameKey: string; answer: 'mesma' | 'outra' | 'nao-sei'; participantId: number | null; rejected: number[] } | null }[]
}

export interface UiMergePlan {
  from: { id: string; name: string; messages: number }
  into: { id: string; name: string; messages: number }
  /** messages that come in */
  moved: number
  /** messages already there, kept once */
  duplicates: number
}

export type UiSyncPhase = 'desligado' | 'qr' | 'conectando' | 'conectado' | 'erro'

export interface UiSyncStatus {
  phase: UiSyncPhase
  /** the code to show while pairing */
  qr: string | null
  account: { name: string | null; phone: string | null } | null
  /** why the connection is off or failed */
  message: string | null
  /** history the phone is still sending after pairing, 0-100 */
  progress: number | null
  /** a sync pass is running */
  busy: boolean
  /** when the person last agreed to the warning, ISO */
  consentAt: string | null
  lastPass: { at: string; added: number; merged: number; chats: number; error: string | null } | null
  /** messages that arrived after the last pass */
  sinceLastPass: number
  selected: number
  /** next periodic pass, ISO */
  nextAt: string | null
  /** screenshots only: a fake connection that never reaches WhatsApp */
  preview?: boolean
}

/** How a WhatsApp conversation merges into Recall: by recent messages, phone, name, as a new chat, or new because two chats looked the same. */
export type UiSyncMatch = 'mensagens' | 'telefone' | 'nome' | 'nova' | 'ambigua' | 'manual'

export interface UiSyncChat {
  jid: string
  name: string
  kind: 'grupo' | 'direta'
  /** last activity WhatsApp reported, ISO */
  lastAt: string | null
  selected: boolean
  /** decided when it is chosen */
  merge: { chatId: string | null; chatName: string | null; reason: UiSyncMatch } | null
  photo: string | null
  /** recent messages in memory, stored if it is chosen now */
  waiting: number
}

export interface UiPerson {
  /** 'h3' for a joined or named person, 'p12' for a participant on its own */
  id: string
  name: string
  isSelf: boolean
  participantIds: string[]
  chatIds: string[]
  messages: number
  scoped: number
  first: string | null
  last: string | null
  /** profile photo saved by the WhatsApp connection, when there is one */
  photo?: string | null
}

export interface UiJoinSuggestion {
  keep: string
  join: string
  reason: 'nome' | 'telefone'
  pair: [number, number]
}

export interface UiJoinUndo {
  moved: { participantId: number; from: number | null }[]
}

/** A stored event; people are the ones it names and the senders of its source messages. */
export interface UiEvent {
  id: string
  chatId: string
  date: string
  title: string
  summary: string
  messageIds: string[]
  personIds: string[]
  /** 3 life-relevant, 2 useful; minor ones are not sent */
  importance: number
}

export interface UiFact {
  id: string
  chatId: string
  text: string
  messageIds: string[]
  /** 'YYYY-MM-DD' it was said; '' when unknown */
  at: string
  category: string
  /** id of the later fact that made this one no longer current */
  replacedBy: string | null
}

/** Someone who never wrote in your chats but is talked about in them. */
export interface UiMentioned {
  id: string
  name: string
  facts: number
}

export interface UiPersonDetail {
  person: UiPerson
  /** one per chat: the name as exported there and how much was written */
  participants: { id: string; chatId: string; name: string; messages: number; lastAt: string | null }[]
  /** true for someone only talked about: no messages, chats or joins of their own */
  mentioned: boolean
  /** who this person is, written from the facts; the messages are where it comes from */
  about: { text: string; messageIds: string[]; /** the name the facts give to a contact saved only as a number */ nameHint: string | null } | null
  /** only facts whose source messages exist, newest first */
  facts: UiFact[]
  events: UiEvent[]
  /** the last messages they wrote, newest first */
  recent: UiMessage[]
  /** every message the facts and events cite */
  messages: UiMessage[]
}

export interface UiTimeline {
  events: UiEvent[]
  /** messages per month, whole archive */
  monthly: { month: string; count: number }[]
  /** every message the events cite */
  messages: UiMessage[]
}

/** A fact a later one made no longer current, with the fact that took its place. */
export interface UiChange {
  personId: string
  before: UiFact
  after: UiFact
}

export interface UiHome {
  /** the stored text about each person who has one */
  about: { personId: string; text: string; nameHint: string | null }[]
  /** newest change first */
  changes: UiChange[]
  /** a few messages written around this day of the year in earlier years, newest year first */
  onThisDay: UiMessage[]
}

export interface UiAsked {
  question: string
  askedAt: string
  answer: UiAnswer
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
  'sync:changed': null
  /** download progress of the local engine */
  'local:progress': UiLocalTask
  /** the engine mode, key or local pieces changed */
  'engine:changed': null
}

export interface UiOnboarding extends OnboardingState {
  show: boolean
}

export interface UiMachine {
  /** the NVIDIA card nvidia-smi reports, if any */
  gpu: string | null
  vramBytes: number | null
  ramBytes: number
  /** free bytes on the disk that would hold the local engine */
  freeBytes: number
}

export interface UiDataUsage {
  folder: string
  /** bytes: the database, media files, profile photos and the WhatsApp session */
  db: number
  media: number
  photos: number
  whatsapp: number
  /** the local engine and its models, outside the data folder */
  models: { folder: string; bytes: number }
  /** what "apagar só o que a IA gerou" would remove */
  derived: DerivedCounts
}
