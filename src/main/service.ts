// Everything the renderer can ask for, over the database and the AI engine.
// No Electron imports here: index.ts wires it to IPC, the smoke run calls it too.
import type { Db } from '../core/db/open.ts'
import type { AiEngine } from '../core/ai/engine.ts'
import { commitImport, loadExport, previewImport, type ImportTarget } from '../core/import/importer.ts'
import { enqueue, listJobs, pause, resume, retry } from '../core/jobs/queue.ts'
import { enqueueForChat, reprocess } from '../core/indexing/handlers.ts'
import { INDEX_VERSION } from '../core/indexing/versions.ts'
import { search } from '../core/search/search.ts'
import { ask, type Answer } from '../core/search/ask.ts'
import { usageSummary } from '../core/ai/usage.ts'
import { addCase, deleteCase, listCases, resolveTargets } from '../core/eval/cases.ts'
import type { Api, JobAction, UiAnswer, UiAskEvent, UiChat, UiImportRun, UiJob, UiMessage, Overview, EngineStatus } from '../shared/api.ts'
import { MESSAGE_COLUMNS, messagesByIds, toCoreFilters, toUiFilters, toUiMessage, type MessageRow } from './convert.ts'
import { createPeopleService } from './peopleService.ts'
import { createMentionService } from './mentionService.ts'
import { storeExportMedia } from '../core/media/fromExport.ts'
import { saveAsked } from '../core/search/history.ts'
import { SYNC_FORMAT } from '../core/sync/ingest.ts'
import { photoLinks } from './sync/photoLinks.ts'
import type { SyncChannels } from './sync/syncService.ts'
import type { EngineChannels } from './engineIpc.ts'
import type { DataChannels } from './dataService.ts'
import type { OnboardingChannels } from './onboardingService.ts'

export interface ServiceDeps {
  db: Db
  engine(): AiEngine | null
  engineStatus(): EngineStatus
  /** something changed that lists on screen depend on */
  changed(what: 'jobs' | 'data'): void
  kickJobs(): void
  emitAsk(askId: string, event: UiAskEvent): void
}

export const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Handlers = { [C in keyof Api]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

export function createService(d: ServiceDeps): Omit<Handlers, 'import:pick' | 'window:act' | 'appearance:get' | 'appearance:set' | SyncChannels | EngineChannels | DataChannels | OnboardingChannels> {
  const { db } = d

  const importRun = (r: Record<string, unknown>): UiImportRun => ({
    id: r.id as number,
    chatId: String(r.chat_id),
    chatName: r.chat_name as string,
    fileName: r.file_name as string,
    importedAt: r.imported_at as string,
    total: r.total as number,
    added: r.added as number,
    alreadyPresent: r.already_present as number,
    mediaFiles: r.media_files as number,
    unparsed: JSON.parse(r.unparsed as string),
  })
  const RUNS = 'SELECT r.*, c.name AS chat_name FROM import_runs r JOIN chats c ON c.id = r.chat_id'

  let askSeq = 0
  const answerToUi = (a: Answer): UiAnswer => {
    if (a.kind === 'resposta') return { kind: 'resposta', segments: a.segments.map((s) => ({ text: s.text, cites: s.cites.map(String) })) }
    if (a.kind === 'contagem') return { ...a, messageIds: a.messageIds.map(String) }
    if (a.kind === 'proximas') return { ...a, messageIds: a.messageIds.map(String) }
    return a
  }
  const answerIds = (a: UiAnswer) => (a.kind === 'resposta' ? a.segments.flatMap((s) => s.cites) : a.kind === 'nao-encontrei' ? [] : a.messageIds)

  // who is who changed: the texts about people are redone for the ones it touched
  const peopleChanged = () => {
    enqueue(db, 'profile', null, INDEX_VERSION.profile)
    d.kickJobs()
    d.changed('data')
    d.changed('jobs')
  }

  return {
    ...createPeopleService(db, peopleChanged),
    // mentioned names and merged chats move facts between people the same way
    ...createMentionService(db, peopleChanged),

    'app:overview'(): Overview {
      const n = (sql: string) => db.prepare(sql).pluck().get() as number
      return {
        chats: n('SELECT count(*) FROM chats'),
        messages: n('SELECT count(*) FROM messages'),
        participants: n('SELECT count(*) FROM participants WHERE person_id IS NULL'),
        selfName: (db.prepare('SELECT name FROM people WHERE is_self = 1').pluck().get() as string | undefined) ?? null,
        today: localToday(),
        engine: d.engineStatus(),
      }
    },

    'import:preview': (path) => previewImport(db, loadExport(path)),

    'import:commit'(path: string, target: ImportTarget) {
      const ex = loadExport(path)
      const r = commitImport(db, ex, target)
      // the files of an export "com mídia"; read by the media job queued below
      storeExportMedia(db, path, ex.parsed.messages, r.messageIds)
      enqueueForChat(db, r.chatId)
      d.kickJobs()
      d.changed('data')
      d.changed('jobs')
      const run = importRun(db.prepare(`${RUNS} WHERE r.id = ?`).get(r.importRunId) as Record<string, unknown>)
      return { ...run, participants: r.participants }
    },

    // what the WhatsApp connection brought is told in its own place (Ajustes > WhatsApp), not as files
    'import:history': () => (db.prepare(`${RUNS} WHERE r.format != ? ORDER BY r.id DESC`).all(SYNC_FORMAT) as Record<string, unknown>[]).map(importRun),

    'chats:list'(): UiChat[] {
      const chats = db.prepare('SELECT id, name, kind FROM chats ORDER BY id').all() as { id: number; name: string; kind: 'group' | 'direct' }[]
      const parts = db
        .prepare(
          `SELECT p.participant_id AS id, p.chat_id, p.name, p.person_key, p.is_self, (SELECT count(*) FROM messages m WHERE m.participant_id = p.participant_id) AS n
           FROM participant_person p ORDER BY n DESC`,
        )
        .all() as { id: number; chat_id: number; name: string; person_key: string; is_self: number; n: number }[]
      const stats = db.prepare('SELECT count(*) n, min(at) first, max(at) last FROM messages WHERE chat_id = ?')
      const monthly = db.prepare('SELECT substr(at, 1, 7) month, count(*) count FROM messages WHERE chat_id = ? GROUP BY month ORDER BY month')
      const lastImport = db.prepare('SELECT file_name, imported_at FROM import_runs WHERE chat_id = ? ORDER BY id DESC LIMIT 1')
      const indexed = db.prepare("SELECT status FROM jobs WHERE chat_id = ? AND kind = 'index' ORDER BY id DESC LIMIT 1").pluck()
      // same filters as chats:derived, so a count always matches the list it stands for
      const v = INDEX_VERSION
      const photos = photoLinks(db)
      const derived = db.prepare(
        `SELECT (SELECT count(*) FROM facts WHERE chat_id = @id AND version = @extract AND id NOT IN (SELECT fact_id FROM fact_links WHERE kind IN ('repeat', 'doubt'))) facts,
                (SELECT count(*) FROM events WHERE chat_id = @id AND version = @extract AND coalesce(importance, 2) >= 2) events,
                (SELECT count(*) FROM summaries WHERE chat_id = @id AND version = @summaries AND length(period) = 7) summaries`,
      )
      return chats.map((c) => {
        const s = stats.get(c.id) as { n: number; first: string | null; last: string | null }
        const li = lastImport.get(c.id) as { file_name: string; imported_at: string } | undefined
        return {
          id: String(c.id),
          name: c.name,
          kind: c.kind === 'group' ? 'grupo' : 'direta',
          participants: parts
            .filter((p) => p.chat_id === c.id)
            .map((p) => ({ id: `p${p.id}`, chatId: String(c.id), name: p.name, personId: p.person_key, isSelf: p.is_self === 1, messages: p.n, photo: photos.participant(p.id) })),
          messageCount: s.n,
          firstAt: s.first,
          lastAt: s.last,
          monthly: monthly.all(c.id) as { month: string; count: number }[],
          lastImport: li ? { fileName: li.file_name, at: li.imported_at } : null,
          indexed: indexed.get(c.id) === 'done',
          derived: derived.get({ id: c.id, extract: v.extract, summaries: v.summaries }) as UiChat['derived'],
          photo: photos.chat(c.id),
        }
      })
    },

    // ponytail: whole chat in one call; page by month if a chat passes ~100k messages
    'chats:messages': (chatId) =>
      (db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE chat_id = ? ORDER BY at, ord, id`).all(Number(chatId)) as MessageRow[]).map(toUiMessage),

    'chats:derived'(chatId) {
      const id = Number(chatId)
      const ids = (json: string) => (JSON.parse(json) as number[]).map(String)
      const v = INDEX_VERSION
      type Row = Record<string, string | number | null>
      return {
        summaries: (db.prepare('SELECT period, text, source_message_ids FROM summaries WHERE chat_id = ? AND version = ? AND length(period) = 7 ORDER BY period').all(id, v.summaries) as Row[]).map((r) => ({
          period: r.period as string,
          text: r.text as string,
          messageIds: ids(r.source_message_ids as string),
        })),
        facts: (db.prepare("SELECT id, participant_id, text, source_message_ids FROM facts WHERE chat_id = ? AND version = ? AND id NOT IN (SELECT fact_id FROM fact_links WHERE kind IN ('repeat', 'doubt')) ORDER BY id").all(id, v.extract) as Row[]).map((r) => ({
          id: String(r.id),
          participantId: r.participant_id === null ? null : `p${r.participant_id}`,
          text: r.text as string,
          messageIds: ids(r.source_message_ids as string),
        })),
        events: (db.prepare('SELECT id, date, title, summary, source_message_ids FROM events WHERE chat_id = ? AND version = ? AND coalesce(importance, 2) >= 2 ORDER BY date').all(id, v.extract) as Row[]).map((r) => ({
          id: String(r.id),
          date: r.date as string,
          title: r.title as string,
          summary: r.summary as string,
          messageIds: ids(r.source_message_ids as string),
        })),
      }
    },

    'messages:get': (ids) => messagesByIds(db, ids),

    async search({ query, filters, order, words, limit }) {
      const r = await search(db, words ? null : d.engine(), { query, filters: toCoreFilters(db, filters), order, today: localToday(), limit })
      const ids = [...new Set(r.passages.flatMap((p) => p.messageIds))]
      return {
        terms: r.parsed.terms,
        readFilters: toUiFilters(r.parsed.filters),
        passages: r.passages.map((p) => ({
          key: String(p.hits[0].messageId),
          chatId: String(p.chatId),
          messageIds: p.messageIds.map(String),
          hits: p.hits.map((h) => ({ id: String(h.messageId), via: h.via })),
          score: p.score,
          at: p.at,
        })),
        messages: messagesByIds(db, ids),
        hitCount: r.hitCount,
        byVia: r.byVia,
        unfiltered: r.unfiltered,
        semantic: r.semantic,
      }
    },

    'ask:start'(question, filters) {
      const askId = `a${++askSeq}`
      void (async () => {
        try {
          for await (const e of ask(db, d.engine(), question, toCoreFilters(db, filters), localToday())) {
            if (e.type === 'sources') d.emitAsk(askId, { type: 'sources', messages: messagesByIds(db, e.messageIds) })
            else if (e.type === 'done') {
              const answer = answerToUi(e.answer)
              // no key or a failed call is not an answer: asking again later must try again
              if (answer.kind !== 'proximas' || answer.reason === 'sem-resposta') saveAsked(db, question, answer)
              d.emitAsk(askId, { type: 'done', answer, messages: messagesByIds(db, answerIds(answer)) })
            } else d.emitAsk(askId, e)
          }
        } catch (err) {
          d.emitAsk(askId, { type: 'error', message: err instanceof Error ? err.message : String(err) })
        }
      })()
      return askId
    },

    'jobs:list'(): UiJob[] {
      const names = new Map((db.prepare('SELECT id, name FROM chats').all() as { id: number; name: string }[]).map((c) => [c.id, c.name]))
      return listJobs(db).map((j) => ({
        id: j.id,
        kind: j.kind,
        chatId: j.chat_id === null ? null : String(j.chat_id),
        chatName: j.chat_id === null ? '' : (names.get(j.chat_id) ?? ''),
        status: j.status,
        progress: j.progress,
        done: j.done_units,
        total: j.total_units,
        attempts: j.attempts,
        error: j.error,
        updatedAt: j.updated_at,
      }))
    },

    'jobs:act'(id, action: JobAction) {
      const fn = action === 'pausar' ? pause : action === 'retomar' ? resume : retry
      const ids = id === 'todos' ? listJobs(db).map((j) => j.id) : [id]
      for (const j of ids) fn(db, j)
      d.kickJobs()
      d.changed('jobs')
    },

    'chats:reprocess'(chatId) {
      reprocess(db, Number(chatId))
      d.kickJobs()
      d.changed('jobs')
    },

    'engine:status': () => d.engineStatus(),

    'engine:usage'(period) {
      const now = new Date()
      return usageSummary(db, period === 'mes' ? new Date(now.getFullYear(), now.getMonth(), 1).toISOString() : null)
    },

    'evalCases:add': (question, messageIds) => addCase(db, question, messageIds.map(Number), localToday()),
    'evalCases:list': () =>
      listCases(db).map((c) => ({ id: c.id, question: c.question, createdOn: c.createdOn, targets: c.targets.length, found: Math.min(c.targets.length, resolveTargets(db, c.targets).length) })),
    'evalCases:delete': (id) => deleteCase(db, id),
  }
}

export type Service = ReturnType<typeof createService>
export type { UiMessage }
