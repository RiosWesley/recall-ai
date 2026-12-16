// Runnable self-check: node src/screens/Conversas/model/check.ts
// Fails if a summary drifts from the period it describes or an extra points at nothing.
import { messageById } from '../../../fixtures/index.ts'
import { chatInfos, removalOf, splitSessions } from './chats.ts'
import { summaries } from './summaries.ts'
import { attachments, replies, systemBefore } from './extras.ts'

const assert = {
  ok(v: unknown, msg = 'check failed') {
    if (!v) throw new Error(msg)
  },
  deepEqual(a: unknown, b: unknown) {
    assert.ok(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} !== ${JSON.stringify(b)}`)
  },
}

const firstIds = new Set(chatInfos.flatMap((c) => splitSessions(c.messages, true).map((s) => s.id)))
for (const id of Object.keys(summaries)) assert.ok(firstIds.has(id), `summary ${id} is not the first message of a period`)
for (const c of chatInfos) {
  if (c.processing) assert.ok(c.sessions.every((s) => !s.summary), `${c.chat.id} is processing but shows summaries`)
  else assert.ok(c.sessions.every((s) => s.summary), `${c.chat.id} has a period without summary`)
}
for (const [reply, quoted] of Object.entries(replies)) {
  const a = messageById.get(reply)
  const b = messageById.get(quoted)
  assert.ok(a && b && a.chatId === b.chatId && b.at < a.at, `reply ${reply} -> ${quoted} must quote an earlier message in the same chat`)
}
for (const id of [...Object.keys(attachments), ...Object.keys(systemBefore)]) assert.ok(messageById.has(id), `extra points at missing ${id}`)

// removal: Pedro's TRT fact cites fam-15 and ped-06, so removing Família only weakens it
const fam = removalOf(chatInfos.find((c) => c.chat.id === 'c-familia')!)
assert.ok(fam.factsWeakened.some((f) => f.id === 'f-pedro-1'))
assert.ok(!fam.factsGone.some((f) => f.id === 'f-pedro-1'))
assert.deepEqual(removalOf(chatInfos.find((c) => c.chat.id === 'c-jorge')!).peopleGone, ['p-jorge'])
console.log('conversas model ok:', firstIds.size, 'periods,', Object.keys(summaries).length, 'summaries')
