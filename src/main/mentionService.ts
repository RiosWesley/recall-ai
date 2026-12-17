// Who a mentioned name is (Pessoas and the person sheet), and merging two chats by hand, over IPC.
import type { Db } from '../core/db/open.ts'
import { resolveKey } from '../core/people/identity.ts'
import { decideMentions, mentionLinksOf, mentionQuestions, undoMentions, unresolvedRefs, type MentionChoice, type MentionRef } from '../core/people/mentions.ts'
import { mergeChats, planMerge, type MergePlan } from '../core/chats/merge.ts'
import type { Api, UiMentionQuestion, UiMergePlan } from '../shared/api.ts'
import { messagesByIds } from './convert.ts'

type Handlers = { [C in keyof Api]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> }
type Channels = 'mentions:list' | 'mentions:decide' | 'mentions:undo' | 'chats:mergePlan' | 'chats:merge'

const toUiPlan = (p: MergePlan): UiMergePlan => ({ ...p, from: { ...p.from, id: String(p.from.id) }, into: { ...p.into, id: String(p.into.id) } })

/** `changed` reloads every list and redoes the people texts the answer touched. */
export function createMentionService(db: Db, changed: () => void): Pick<Handlers, Channels> {
  const after = <T>(r: T) => (changed(), r)
  return {
    'mentions:list'(personId) {
      const key = personId ? resolveKey(db, personId) : null
      const all = mentionQuestions(db, { withOpen: !!personId })
      const questions = personId ? all.filter((q) => key && q.candidates.some((c) => c.key === key)) : all
      const ui: UiMentionQuestion[] = questions.map((q) => ({
        chatId: String(q.chatId),
        nameKey: q.nameKey,
        name: q.name,
        reason: q.reason,
        candidates: q.candidates.map((c) => ({ personId: c.key, name: c.name, exact: c.exact })),
        linked: q.linked,
        answer: q.answer === 'mesma' ? null : q.answer,
        stake: q.stake,
        messageIds: q.messageIds.map(String),
      }))
      const links = key ? mentionLinksOf(db, key).map((l) => ({ ...l, chatId: String(l.chatId) })) : []
      return { questions: ui, links, messages: messagesByIds(db, ui.flatMap((q) => q.messageIds)) }
    },

    'mentions:decide'(refs, choice) {
      // a name with no chat stands for every chat where it is nobody known yet
      const list: MentionRef[] = refs.flatMap((r) => (r.chatId === undefined ? unresolvedRefs(db, r.nameKey) : [{ chatId: Number(r.chatId), nameKey: r.nameKey.replace(/^n:/, '') }]))
      if (!list.length) throw new Error('Nenhuma citação para ligar.')
      const core: MentionChoice = choice.kind === 'mesma' ? { kind: 'mesma', personKey: choice.personId } : choice.kind === 'outra' ? { kind: 'outra', notKeys: choice.notPersonIds } : choice
      return after(decideMentions(db, list, core))
    },

    'mentions:undo': (undo) => after(undoMentions(db, undo)),

    'chats:mergePlan': (from, into) => toUiPlan(planMerge(db, Number(from), Number(into))),
    'chats:merge': (from, into) => after(toUiPlan(mergeChats(db, Number(from), Number(into)))),
  }
}
