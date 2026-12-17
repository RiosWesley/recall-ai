// Builds the synthetic WhatsApp exports in eval/data from the fixture texts in eval/fixtures
// (read as text, never imported), plus seeded filler and the awkward cases.
// Run once: node eval/generate.ts. The output is committed; the eval never reads the fixtures.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32 } from 'node:zlib'

const here = dirname(fileURLToPath(import.meta.url))
const fixtures = join(here, 'fixtures')
const out = join(here, 'data')

// --- read the fixture texts -------------------------------------------------
const peopleSrc = readFileSync(join(fixtures, 'people.ts'), 'utf8')
const names = new Map([...peopleSrc.matchAll(/id: 'p-(\w+)', name: '([^']+)'/g)].map((m) => [m[1], m[2]]))
const chatsSrc = readFileSync(join(fixtures, 'chats.ts'), 'utf8')
const chats = [...chatsSrc.matchAll(/id: 'c-(\w+)', name: '([^']+)', kind: '(\w+)'[\s\S]*?memberIds: \[([^\]]+)\]/g)].map((m) => ({
  id: m[1],
  name: m[2],
  group: m[3] === 'grupo',
  members: [...m[4].matchAll(/'p-(\w+)'/g)].map((x) => x[1]),
}))

interface Msg {
  at: Date
  sender: string | null
  body: string
  key?: string
  media?: boolean
}

function fixtureRows(chatId: string): Msg[] {
  const src = readFileSync(join(fixtures, 'messages', `${chatId}.ts`), 'utf8')
  const prefix = /build\('(\w+)'/.exec(src)![1]
  return [...src.matchAll(/\[(\d+), '([\d-]+ [\d:]+)', '(\w+)', '((?:[^'\\]|\\.)*)'\]/g)].map((m) => ({
    key: `${prefix}-${m[1].padStart(2, '0')}`,
    at: new Date(`${m[2].replace(' ', 'T')}:00Z`),
    sender: names.get(m[3])!,
    body: m[4].replace(/\\'/g, "'"),
  }))
}

// --- seeded filler ----------------------------------------------------------
// mulberry32: a plain LCG repeated whole sequences across chats
let seed = 20241216
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]

const CHATTER = [
  'bom dia', 'bom dia gente', 'boa noite', 'kkkkkk', 'kkkk', 'verdade', 'pode ser', 'vou ver aqui', 'tô chegando', 'chego em 10 min',
  'alguém viu o jogo ontem?', 'que calor hoje', 'que frio hoje', 'amanhã eu vejo isso', 'valeu!', 'obrigada', 'manda foto', 'hahaha',
  'tô no trânsito', 'depois te ligo', 'sim', 'não sei', 'combinado', 'pode deixar', 'saudade de vocês', 'que dia', 'falou',
  'vi agora', 'demais', 'top', 'ok', 'kkkkkkkkk socorro', 'semana corrida', 'vamos marcar alguma coisa', 'tô morta de sono',
  'choveu muito aí?', 'acabei de chegar em casa', 'esqueci completamente', 'me lembra amanhã', 'que preguiça de segunda',
]
// words that also appear in the questions, in messages that do not answer them
const DISTRACTORS = [
  'comprei pão na padaria agora', 'o joelho tá reclamando depois do treino', 'camarão tá caríssimo na feira', 'natal tá chegando hein',
  'o contrato do celular venceu, vou trocar de plano', 'esse remédio de gripe me dá sono', 'a pousada do ano passado era melhor',
  'o chaveiro fez a cópia errada da chave do portão', 'preciso marcar o médico, faz tempo', 'esse aluguel de carro tá caro',
  'o gato da vizinha apareceu de novo', 'o show foi cancelado por causa da chuva', 'a receita de bolo deu errado de novo',
  'treino puxado hoje', 'a reunião de terça mudou de horário', 'vi um vestido verde lindo na vitrine', 'transação recusada no cartão de novo',
]
const MULTILINE = [
  'lista do mercado:\n- leite\n- ovos\n- café\n- banana',
  'gente, resumo de hoje:\n1. ninguém respondeu\n2. eu desisti\n3. amanhã a gente vê',
  'endereço:\nRua das Flores, 120\napto 31\ninterfone 31',
]

// chats come in bursts: a session of a few messages minutes apart, then silence
function filler(members: string[], count: number): Msg[] {
  const start = Date.UTC(2024, 0, 5)
  const span = Date.UTC(2026, 11, 15) - start
  const msgs: Msg[] = []
  while (msgs.length < count) {
    let at = start + Math.floor((rnd() * span) / 60_000) * 60_000
    const size = 2 + Math.floor(rnd() * 7)
    for (let i = 0; i < size; i++) {
      at += Math.floor(rnd() * 6) * 60_000
      const r = rnd()
      const sender = names.get(pick(members))!
      const when = new Date(at)
      if (r < 0.06) msgs.push({ at: when, sender, body: '', media: true })
      else if (r < 0.1) msgs.push({ at: when, sender, body: pick(DISTRACTORS) })
      else if (r < 0.12) msgs.push({ at: when, sender, body: pick(MULTILINE) })
      // identical messages in the same minute: both must survive import
      else if (r < 0.14) msgs.push({ at: when, sender, body: 'kkkkkkkk' }, { at: when, sender, body: 'kkkkkkkk' })
      else msgs.push({ at: when, sender, body: pick(CHATTER) })
    }
  }
  return msgs
}

// --- writers per export format ----------------------------------------------
const LRM = '\u200e'
const NNBSP = '\u202f'
const p2 = (n: number) => String(n).padStart(2, '0')
const dmy = (d: Date) => `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
const hm = (d: Date) => `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`

type Format = 'android-pt' | 'iphone-pt' | 'android-en'

function line(f: Format, m: Msg, sec: number, chatName: string): string {
  const d = m.at
  if (f === 'android-pt') {
    const head = `${dmy(d)} ${hm(d)} - `
    if (!m.sender) return head + m.body
    return `${head}${m.sender}: ${m.media ? '<Mídia oculta>' : m.body}`
  }
  if (f === 'iphone-pt') {
    const head = `[${dmy(d)}, ${hm(d)}:${p2(sec)}] `
    if (!m.sender) return `${LRM}${head}${chatName}: ${LRM}${m.body}`
    return m.media ? `${LRM}${head}${m.sender}: ${LRM}${pick(['imagem ocultada', 'áudio ocultado', 'figurinha omitida'])}` : `${head}${m.sender}: ${m.body}`
  }
  const h = d.getUTCHours()
  const head = `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(2)}, ${h % 12 || 12}:${p2(d.getUTCMinutes())}${NNBSP}${h < 12 ? 'AM' : 'PM'} - `
  if (!m.sender) return head + m.body
  return `${head}${m.sender}: ${m.media ? '<Media omitted>' : m.body}`
}

const SYSTEM: Record<Format, (creator: string, group: boolean, chatName: string) => string[]> = {
  'android-pt': (c, g, n) => [
    'As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta. Ninguém fora desta conversa, nem mesmo o WhatsApp, pode ler, ouvir ou compartilhar o conteúdo delas.',
    ...(g ? [`${c} criou o grupo "${n}"`, `${c} adicionou você`] : []),
  ],
  'iphone-pt': (c, g) => [
    'As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.',
    ...(g ? [`${c} adicionou você`] : []),
  ],
  'android-en': () => ['Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read, listen to, or share them.'],
}

function exportText(f: Format, chat: (typeof chats)[number], msgs: Msg[]): string {
  const first = msgs[0].at
  const sys = SYSTEM[f](names.get(chat.members[1])!, chat.group, chat.name).map((body) => ({ at: new Date(first.getTime() - 3600_000), sender: null, body }))
  return [...sys, ...msgs].map((m) => line(f, m, Math.floor(rnd() * 60), chat.name)).join('\n') + '\n'
}

// --- a stored zip, enough for the importer ------------------------------------
function zip(files: [string, Buffer][]): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, data] of files) {
    const n = Buffer.from(name)
    const crc = crc32(data)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0), lh.writeUInt16LE(20, 4), lh.writeUInt16LE(0x800, 6), lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(data.length, 18), lh.writeUInt32LE(data.length, 22), lh.writeUInt16LE(n.length, 26)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0), ch.writeUInt16LE(20, 4), ch.writeUInt16LE(20, 6), ch.writeUInt16LE(0x800, 8), ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(data.length, 20), ch.writeUInt32LE(data.length, 24), ch.writeUInt16LE(n.length, 28), ch.writeUInt32LE(offset, 42)
    locals.push(lh, n, data)
    central.push(ch, n)
    offset += 30 + n.length + data.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0), end.writeUInt16LE(files.length, 8), end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(cd.length, 12), end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}

// --- build ------------------------------------------------------------------
const PLAN: Record<string, { format: Format; zip?: 'android' | 'iphone'; filler: number }> = {
  familia: { format: 'android-pt', filler: 900 },
  turma: { format: 'android-pt', filler: 800 },
  pagali: { format: 'iphone-pt', zip: 'iphone', filler: 800 },
  thiago: { format: 'iphone-pt', filler: 1200 },
  jorge: { format: 'android-en', filler: 60 },
  corrida: { format: 'android-pt', zip: 'android', filler: 300 },
  pedro: { format: 'android-pt', filler: 260 },
  casamento: { format: 'iphone-pt', filler: 150 },
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const manifest: { file: string; chat: string; keys: Record<string, number> }[] = []

for (const chat of chats) {
  const plan = PLAN[chat.id]
  const msgs = [...fixtureRows(chat.id), ...filler(chat.members, plan.filler)].sort((a, b) => a.at.getTime() - b.at.getTime())
  const text = exportText(plan.format, chat, msgs)
  // the line where each fixture message starts, to find it after import
  const lines = text.split('\n')
  const keys: Record<string, number> = {}
  let cursor = 0
  for (const m of msgs) {
    if (!m.key) continue
    const firstLine = m.body.split('\n')[0]
    while (!lines[cursor].includes(`${m.sender}: ${firstLine}`)) cursor++
    keys[m.key] = cursor + 1
  }
  const base = `Conversa do WhatsApp com ${chat.name}`
  let file: string
  if (plan.zip === 'iphone') {
    file = `${base}.zip`
    writeFileSync(join(out, file), zip([['_chat.txt', Buffer.from(text)], ['00000003-PHOTO-2025-03-18-15-00-00.jpg', Buffer.from('not really a photo')]]))
  } else if (plan.zip === 'android') {
    file = `${base}.zip`
    writeFileSync(join(out, file), zip([[`${base}.txt`, Buffer.from(text)], ['IMG-20240818-WA0001.jpg', Buffer.from('not really a photo')]]))
  } else {
    file = `${base}.txt`
    writeFileSync(join(out, file), text)
  }
  manifest.push({ file, chat: chat.name, keys })

  // an older, shorter export of the family chat, imported first to exercise the merge
  if (chat.id === 'familia') {
    const older = msgs.filter((m) => m.at < new Date('2025-06-01T00:00:00Z'))
    mkdirSync(join(out, 'older'), { recursive: true })
    writeFileSync(join(out, 'older', `${base}.txt`), exportText(plan.format, chat, older))
  }
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1))
console.log(`wrote ${manifest.length} exports to ${out}`)
