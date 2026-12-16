import type { Fixtures } from './types.ts'
import { people, USER_ID } from './people.ts'
import { chats } from './chats.ts'
import { facts } from './facts.ts'
import { timeline } from './timeline.ts'
import { questions, merges, imports, jobs, settings } from './records.ts'
import { familia } from './messages/familia.ts'
import { turma } from './messages/turma.ts'
import { pagali } from './messages/pagali.ts'
import { thiago } from './messages/thiago.ts'
import { jorge } from './messages/jorge.ts'
import { corrida } from './messages/corrida.ts'
import { pedro } from './messages/pedro.ts'
import { casamento } from './messages/casamento.ts'

const messages = [...familia, ...turma, ...pagali, ...thiago, ...jorge, ...corrida, ...pedro, ...casamento].sort(
  (a, b) => a.at.localeCompare(b.at),
)

export const data: Fixtures = {
  userId: USER_ID,
  people,
  chats,
  messages,
  facts,
  timeline,
  questions,
  merges,
  imports,
  jobs,
  settings,
}

export const personById = new Map(people.map((p) => [p.id, p]))
export const chatById = new Map(chats.map((c) => [c.id, c]))
export const messageById = new Map(messages.map((m) => [m.id, m]))

/** The fixture's "today"; relative dates are computed from it. */
export const NOW = '2026-12-16T12:00:00'

export { USER_ID }
export { circleLabels } from './people.ts'
export type * from './types.ts'
