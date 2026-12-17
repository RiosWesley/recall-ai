// The 'profile' job: reads each person's facts in order of time and records which ones a later fact
// replaced, which ones only repeat another, and a short text about who the person is. Facts are
// never rewritten or deleted here: links only say how to show them.
import type { Db } from '../db/open.ts'
import type { JobContext } from '../jobs/runner.ts'
import type { AiEngine, JsonSchema } from '../ai/engine.ts'
import { EngineError } from '../ai/engine.ts'
import { sha1 } from '../import/identity.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { nameKey } from './joins.ts'
import { mentionResolver } from './mentions.ts'
import { identityOf } from './identity.ts'

export interface FactRow {
  id: number
  text: string
  category: string
  importance: number
  at: string
}

export interface Entity {
  /** a person key ('h3', 'p12'), or 'n:<normalised name>' for someone only mentioned */
  key: string
  name: string
  role: 'self' | 'participant' | 'mentioned'
  facts: FactRow[]
}

const FACT_COLUMNS = "f.id, f.text, coalesce(f.category, 'outro') category, coalesce(f.importance, 2) importance, coalesce(f.at, '') at"

/** Everyone facts are about: people in your chats by their joined identity, mentioned people by name. */
export function entities(db: Db): Entity[] {
  const v = INDEX_VERSION.extract
  const out = new Map<string, Entity>()
  const own = db
    .prepare(
      `SELECT ${FACT_COLUMNS}, p.person_key key, p.name, p.is_self FROM facts f JOIN participant_person p ON p.participant_id = f.participant_id
       WHERE f.version = ? ORDER BY f.at, f.id`,
    )
    .all(v) as (FactRow & { key: string; name: string; is_self: number })[]
  for (const { key, name, is_self, ...fact } of own) {
    if (!out.has(key)) out.set(key, { key, name, role: is_self ? 'self' : 'participant', facts: [] })
    out.get(key)!.facts.push(fact)
  }
  const mentioned = db.prepare(`SELECT ${FACT_COLUMNS}, f.subject, f.chat_id FROM facts f WHERE f.version = ? AND f.participant_id IS NULL AND f.subject IS NOT NULL ORDER BY f.at, f.id`).all(v) as (FactRow & {
    subject: string
    chat_id: number
  })[]
  const spellings = new Map<string, Map<string, number>>()
  const ownerOf = mentionResolver(db)
  for (const { subject, chat_id, ...fact } of mentioned) {
    // a name that is someone from the chats (decided per chat, mentions.ts) adds to that person's facts
    const owner = ownerOf(chat_id, subject)
    if (owner) {
      if (!out.has(owner)) {
        const who = identityOf(db, owner)
        if (who) out.set(owner, { key: owner, name: who.name, role: who.isSelf ? 'self' : 'participant', facts: [] })
      }
      out.get(owner)?.facts.push(fact)
      continue
    }
    const key = `n:${nameKey(subject)}`
    if (!out.has(key)) out.set(key, { key, name: subject, role: 'mentioned', facts: [] })
    out.get(key)!.facts.push(fact)
    const seen = spellings.get(key) ?? new Map<string, number>()
    spellings.set(key, seen.set(subject, (seen.get(subject) ?? 0) + 1))
  }
  // the spelling used most often names the person
  for (const [key, seen] of spellings) out.get(key)!.name = [...seen].sort((a, b) => b[1] - a[1])[0][0]
  for (const e of out.values()) e.facts.sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id)
  return [...out.values()]
}

const pair = (a: string, b: string): JsonSchema => ({ type: 'array', items: { type: 'object', properties: { [a]: { type: 'integer' }, [b]: { type: 'integer' } }, required: [a, b] } })
const linksSchema: JsonSchema = {
  type: 'object',
  properties: { replaced: pair('old', 'new'), repeats: pair('id', 'of'), doubt: { type: 'array', items: { type: 'integer' } } },
  required: ['replaced', 'repeats', 'doubt'],
}
const aboutSchema: JsonSchema = { type: 'object', properties: { text: { type: 'string' }, fact_ids: { type: 'array', items: { type: 'integer' } }, name: { type: 'string' } }, required: ['text', 'fact_ids'] }

/** A contact that was not saved in the phone comes in the export as its number. */
export const isNumber = (name: string) => /^[+\d\s().-]{8,}$/.test(name)

/** A name read by the model is kept only if it looks like one: a few words of letters. */
export const validName = (x: unknown): string | null => (typeof x === 'string' && /^\p{Lu}[\p{L}'.-]+( [\p{L}'.-]+){0,3}$/u.test(x.trim()) ? x.trim() : null)

const LINKS_SYSTEM = `Você recebe fatos anotados sobre uma pessoa ao longo do tempo, um por linha: "id | data | categoria | fato". Diga como eles se relacionam.
Percorra assunto por assunto (emprego, salário, onde estuda, namoro, onde mora, cada plano, cada projeto, cada aparelho). Em cada assunto só o estado mais recente continua valendo: os anteriores foram substituídos pelo fato que os atualizou. Dois salários, dois empregos principais ou duas faculdades não valem ao mesmo tempo, a menos que os fatos digam que sim.
- "replaced": pares {old, new} em que o fato "new", mais recente, mostra que o fato "old" deixou de valer (saiu do emprego que tinha, mudou de salário, de curso, de cidade, terminou o namoro, desistiu ou cumpriu um plano, trocou o aparelho que tinha).
  Um fato não substitui outro só por ser do mesmo assunto: ter um PS5 não substitui ter um celular; um segundo emprego não substitui o primeiro se os dois seguem ao mesmo tempo.
  Um plano é substituído pelo fato que o cumpre, o abandona ou mostra que a situação que ele supunha acabou (planejava crescer numa empresa da qual depois saiu).
- "repeats": pares {id, of} em que o fato "id" só repete o que o fato "of" já diz, sem acrescentar nada, mesmo dito em outra data (namora a mesma pessoa, estuda no mesmo lugar, o mesmo e-mail). Mantenha como "of" o mais completo.
- "doubt": ids de fatos que destoam de todos os outros e parecem brincadeira, ironia ou engano de quem anotou: por exemplo um único fato dizendo outra faculdade ou outra cidade, cercado antes e depois por fatos que dizem a de sempre. Um fato assim nunca substitui os outros.
Na dúvida, não ligue. Use só os ids da lista.`

const ABOUT_RULES = `Regras:
- Português do Brasil com acentuação correta. Fale com a pessoa ("você"), em frases corridas.
- Fique no que pesa na vida: trabalho, estudo, projetos, relacionamento, onde mora, planos sérios. Deixe de fora miudezas (compras pequenas, um comentário solto, o que foi dito por último só por ser recente).
- Quando fatos de datas diferentes se contradizem, vale o mais recente.
- O que vier em "Já mudou" não vale mais: use só para contar, no passado, de onde vem a relação.
- Use só os fatos da lista. Não invente, não elogie, e não comente o que falta ("os registros não mostram...").
- Em "fact_ids", os ids dos fatos usados.`

const NAME_RULE = `\n- Essa pessoa está salva só pelo número. Se os fatos dizem com clareza como ela se chama, escreva o texto usando o nome e ponha o nome em "name"; se não dizem, deixe "name" vazio e chame de "essa pessoa".`

const aboutSystem = (e: Entity, self: string | null) =>
  e.role === 'self'
    ? `Você recebe fatos anotados sobre ${e.name}, que exportou as conversas e aparece neles como "você", em ordem de tempo. Escreva de 2 a 4 frases sobre como está a vida dela hoje.\n${ABOUT_RULES}`
    : `Você recebe fatos anotados sobre ${e.name}, em ordem de tempo, tirados das conversas de WhatsApp de ${self ?? 'outra pessoa'}, com quem você fala (nos fatos essa pessoa já aparece como "você"). Escreva de 2 a 3 frases: primeiro quem é ${e.name} para a pessoa, olhando a relação inteira e não só o assunto mais recente (amigo, colega de faculdade, chefe, professor; de onde se conhecem, o que fazem ou fizeram juntos), depois como ${e.name} está hoje.\n${ABOUT_RULES}${isNumber(e.name) ? NAME_RULE : ''}`

const line = (f: FactRow) => `${f.id} | ${f.at} | ${f.category} | ${f.text}`
const GROUP_MAX = 90

/** categories whose facts update one another (a salary changes with the job) */
const TOPICS = [['trabalho', 'dinheiro'], ['estudo'], ['relacionamento', 'familia', 'moradia', 'saude'], ['projeto'], ['posse', 'gosto', 'contato', 'outro']]

/**
 * Facts are compared in groups small enough to read carefully: all together, or by topic.
 * Plans are ended by facts of any topic (planned to buy, then bought), so they get a group
 * of their own next to everything that weighs.
 */
export function groups(facts: FactRow[]): FactRow[][] {
  if (facts.length <= GROUP_MAX) return [facts]
  const plans = facts.filter((f) => f.category === 'plano')
  const byTopic = TOPICS.map((t) => facts.filter((f) => t.includes(f.category)).slice(-GROUP_MAX))
  const around = facts.filter((f) => f.category !== 'plano' && f.importance >= 2 && plans.length && f.at >= plans[0].at).slice(-(2 * GROUP_MAX))
  return [...byTopic, [...plans, ...around].sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id)]
}

export interface Link {
  factId: number
  /** 'doubt' points at itself: the fact is set aside, not tied to another */
  kind: 'replaced' | 'repeat' | 'doubt'
  otherId: number
}

/** Keeps only links between facts of the group that respect time: nothing is replaced by an older fact. */
export function validateLinks(out: unknown, facts: FactRow[]): Link[] {
  const byId = new Map(facts.map((f) => [f.id, f]))
  const o = (typeof out === 'object' && out !== null ? out : {}) as { replaced?: unknown; repeats?: unknown; doubt?: unknown }
  const rows = (x: unknown) => (Array.isArray(x) ? (x.filter((r) => typeof r === 'object' && r !== null) as Record<string, unknown>[]) : [])
  const links = new Map<number, Link>()
  const doubted = new Set((Array.isArray(o.doubt) ? o.doubt : []).filter((id): id is number => byId.has(id as number)))
  for (const id of doubted) links.set(id, { factId: id, kind: 'doubt', otherId: id })
  for (const r of rows(o.repeats)) {
    const a = byId.get(r.id as number)
    const b = byId.get(r.of as number)
    if (a && b && a.id !== b.id && !links.has(a.id) && !doubted.has(b.id)) links.set(a.id, { factId: a.id, kind: 'repeat', otherId: b.id })
  }
  for (const r of rows(o.replaced)) {
    const a = byId.get(r.old as number)
    const b = byId.get(r.new as number)
    if (a && b && a.id !== b.id && a.at <= b.at && !links.has(a.id) && !doubted.has(b.id)) links.set(a.id, { factId: a.id, kind: 'replaced', otherId: b.id })
  }
  // a fact cannot repeat one that in turn repeats it
  for (const l of [...links.values()]) if (l.kind === 'repeat' && links.get(l.otherId)?.kind === 'repeat' && links.get(l.otherId)!.otherId === l.factId) links.delete(l.factId)
  return [...links.values()]
}

async function profileOf(e: Entity, engine: AiEngine, self: string | null) {
  const links: Link[] = []
  for (const g of groups(e.facts).filter((g) => g.length > 1)) {
    const out = await engine.generateStructured({ system: LINKS_SYSTEM, prompt: `Fatos sobre ${e.name}:\n${g.map(line).join('\n')}`, schema: linksSchema, purpose: 'perfil' })
    // a fact tied in an earlier group keeps that tie
    const tied = new Set(links.map((l) => l.factId))
    links.push(...validateLinks(out, g).filter((l) => !tied.has(l.factId)))
  }
  const linked = new Set(links.map((l) => l.factId))
  // the text is about the present: what still holds, the weightiest and latest first in line
  const current = e.facts.filter((f) => !linked.has(f.id) && f.importance >= 2)
  const chosen = [...current].sort((a, b) => b.importance - a.importance || b.at.localeCompare(a.at)).slice(0, 60).sort((a, b) => a.at.localeCompare(b.at))
  // what changed still tells where the relationship comes from (was your boss, studied with you)
  const replaced = new Set(links.filter((l) => l.kind === 'replaced').map((l) => l.factId))
  const past = e.facts.filter((f) => replaced.has(f.id) && f.importance >= 3).slice(-15)
  let about = { text: '', factIds: [] as number[], nameHint: null as string | null }
  if (chosen.length >= (e.role === 'mentioned' ? 3 : 1)) {
    const out = (await engine.generateStructured({ system: aboutSystem(e, self), prompt: `Fatos sobre ${e.name}:\n${chosen.map(line).join('\n')}${past.length ? `\n\nJá mudou (não vale mais):\n${past.map(line).join('\n')}` : ''}`, schema: aboutSchema, purpose: 'perfil' })) as {
      text?: unknown
      fact_ids?: unknown
      name?: unknown
    }
    const allowed = new Set(chosen.map((f) => f.id))
    const factIds = Array.isArray(out?.fact_ids) ? [...new Set(out.fact_ids.filter((n): n is number => allowed.has(n as number)))] : []
    // a text with nothing under it is not shown
    if (typeof out?.text === 'string' && out.text.trim() && factIds.length) about = { text: out.text.trim(), factIds, nameHint: isNumber(e.name) ? validName(out.name) : null }
  }
  return { links, about }
}

export async function profile({ db, engine, progress, shouldStop }: JobContext) {
  if (!engine) throw new EngineError('Configure a chave do Gemini em Ajustes.', 'auth')
  const v = INDEX_VERSION.profile
  // links and texts whose facts were re-extracted since are gone with them
  db.exec('DELETE FROM fact_links WHERE fact_id NOT IN (SELECT id FROM facts) OR other_id NOT IN (SELECT id FROM facts)')
  const list = entities(db)
  db.prepare('DELETE FROM profiles WHERE entity NOT IN (SELECT value FROM json_each(?))').run(JSON.stringify(list.map((e) => e.key)))
  const self = list.find((e) => e.role === 'self')?.name ?? null
  const stored = db.prepare('SELECT input_sha1 FROM profiles WHERE entity = ? AND version = ?').pluck()
  let done = 0
  let next = 0
  const worker = async () => {
    while (next < list.length && !shouldStop()) {
      const e = list[next++]
      const input = sha1(e.facts.map((f) => `${f.id}:${f.text}`).join('\n'))
      if (stored.get(e.key, v) !== input) {
        const r = await profileOf(e, engine, self)
        db.transaction(() => {
          db.prepare('DELETE FROM fact_links WHERE fact_id IN (SELECT value FROM json_each(?))').run(JSON.stringify(e.facts.map((f) => f.id)))
          const link = db.prepare('INSERT OR REPLACE INTO fact_links (fact_id, kind, other_id) VALUES (?, ?, ?)')
          for (const l of r.links) link.run(l.factId, l.kind, l.otherId)
          db.prepare('INSERT OR REPLACE INTO profiles (entity, version, model, input_sha1, text, fact_ids, name_hint) VALUES (?, ?, ?, ?, ?, ?, ?)').run(e.key, v, engine.models.extract, input, r.about.text, JSON.stringify(r.about.factIds), r.about.nameHint)
        })()
      }
      progress(++done, list.length)
    }
  }
  await Promise.all(Array.from({ length: engine.parallel?.('perfil') ?? 4 }, worker))
}
