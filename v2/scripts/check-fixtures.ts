// Asserts every id referenced by the fixtures exists. Run: npm run check:fixtures
import { data, personById, chatById, messageById } from '../src/fixtures/index.ts'

const errors: string[] = []
const msg = (where: string, id: string) => messageById.has(id) || errors.push(`${where}: mensagem ${id} não existe`)
const person = (where: string, id: string) => personById.has(id) || errors.push(`${where}: pessoa ${id} não existe`)
const chat = (where: string, id: string) => chatById.has(id) || errors.push(`${where}: conversa ${id} não existe`)

const ids = new Set<string>()
for (const m of data.messages) {
  if (ids.has(m.id)) errors.push(`mensagem duplicada ${m.id}`)
  ids.add(m.id)
  chat(m.id, m.chatId)
  person(m.id, m.senderId)
  if (!chatById.get(m.chatId)?.memberIds.includes(m.senderId)) errors.push(`${m.id}: ${m.senderId} não é membro de ${m.chatId}`)
  if (Number.isNaN(Date.parse(m.at))) errors.push(`${m.id}: data inválida ${m.at}`)
}
person('userId', data.userId)
for (const c of data.chats) {
  c.memberIds.forEach((p) => person(c.id, p))
  if (!data.imports.some((i) => i.id === c.importId)) errors.push(`${c.id}: importação ${c.importId} não existe`)
}
for (const f of data.facts) {
  person(f.id, f.personId)
  if (!f.evidenceMessageIds.length) errors.push(`${f.id}: fato sem evidência`)
  f.evidenceMessageIds.forEach((m) => msg(f.id, m))
}
for (const e of data.timeline) {
  e.personIds.forEach((p) => person(e.id, p))
  e.messageIds.forEach((m) => msg(e.id, m))
}
for (const q of data.questions) {
  q.citedMessageIds.forEach((m) => msg(q.id, m))
  if (q.found !== q.citedMessageIds.length > 0) errors.push(`${q.id}: "found" não bate com as citações`)
}
for (const g of data.merges) {
  g.personIds.forEach((p) => person(g.id, p))
  g.evidenceMessageIds.forEach((m) => msg(g.id, m))
}
data.imports.forEach((i) => chat(i.id, i.chatId))
data.jobs.forEach((j) => j.chatId && chat(j.id, j.chatId))

const others = data.people.filter((p) => !p.isUser)
const silent = others.filter((p) => !data.messages.some((m) => m.senderId === p.id))
silent.forEach((p) => errors.push(`${p.id}: nenhuma mensagem`))

const years = data.messages.map((m) => m.at.slice(0, 4))
console.log(
  `${data.messages.length} mensagens, ${others.length} pessoas, ${data.chats.length} conversas, ${data.facts.length} fatos, ` +
    `${years[0]} a ${years.at(-1)}`,
)
if (errors.length) {
  console.error(`\n${errors.length} problema(s):\n` + errors.join('\n'))
  process.exit(1)
}
console.log('Fixtures ok: todas as referências existem.')
