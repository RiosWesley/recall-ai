import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseExport } from './parse.ts'

const LRM = '‎'
const NNBSP = ' '

test('android pt-BR: multi-line, system, media, deleted', () => {
  const r = parseExport(
    [
      '03/02/2024 09:10 - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.',
      '03/02/2024 09:11 - Helena criou o grupo "Família: Duarte"',
      '03/02/2024 09:12 - Helena: Bom dia família!',
      'Segunda linha',
      '',
      'Quarta linha: com dois pontos',
      '03/02/2024 09:13 - Roberto: <Mídia oculta>',
      '03/02/2024 09:14 - Pedro: Esta mensagem foi apagada',
      '03/02/2024 09:15 - Sr. Jorge: IMG-20240203-WA0001.jpg (arquivo anexado)',
    ].join('\r\n'),
  )
  assert.deepEqual(r.format, { platform: 'android', dateOrder: 'dmy', clock: '24h' })
  assert.equal(r.unparsed.length, 0)
  assert.deepEqual(
    r.messages.map((m) => [m.at, m.sender, m.kind, m.mediaType]),
    [
      ['2024-02-03T09:10', null, 'system', null],
      ['2024-02-03T09:11', null, 'system', null],
      ['2024-02-03T09:12', 'Helena', 'text', null],
      ['2024-02-03T09:13', 'Roberto', 'media', 'other'],
      ['2024-02-03T09:14', 'Pedro', 'deleted', null],
      ['2024-02-03T09:15', 'Sr. Jorge', 'media', 'image'],
    ],
  )
  assert.equal(r.messages[2].body, 'Bom dia família!\nSegunda linha\n\nQuarta linha: com dois pontos')
})

test('iphone pt-BR: seconds, LRM marks, group system line with chat name as sender', () => {
  const r = parseExport(
    [
      `${LRM}[16/03/2024, 07:02:13] Família Duarte: ${LRM}Helena adicionou você`,
      `[16/03/2024, 07:02:40] Marina Duarte: Parabéns mãe!!!`,
      `${LRM}[16/03/2024, 07:03:01] Helena: ${LRM}imagem ocultada`,
      `${LRM}[16/03/2024, 07:03:05] Helena: ${LRM}<anexado: 00000012-AUDIO-2024-03-16-07-03-05.opus>`,
    ].join('\n'),
  )
  assert.equal(r.format?.platform, 'iphone')
  assert.deepEqual(
    r.messages.map((m) => [m.at, m.sec, m.sender, m.kind, m.mediaType]),
    [
      ['2024-03-16T07:02', 13, null, 'system', null],
      ['2024-03-16T07:02', 40, 'Marina Duarte', 'text', null],
      ['2024-03-16T07:03', 1, 'Helena', 'media', 'image'],
      ['2024-03-16T07:03', 5, 'Helena', 'media', 'audio'],
    ],
  )
})

test('english 12h exports, android and iphone, with narrow no-break space before PM', () => {
  const android = parseExport(`2/3/24, 9:12${NNBSP}PM - Helena: Hi\n2/14/24, 12:05${NNBSP}AM - Helena: <Media omitted>`)
  assert.equal(android.format?.dateOrder, 'mdy')
  assert.deepEqual(android.messages.map((m) => m.at), ['2024-02-03T21:12', '2024-02-14T00:05'])
  assert.equal(android.messages[1].kind, 'media')

  const iphone = parseExport(`[2/3/24, 9:12:45${NNBSP}AM] Helena: image omitted`)
  assert.deepEqual([iphone.messages[0].at, iphone.messages[0].mediaType], ['2024-02-03T09:12', 'image'])
})

test('ambiguous day/month is decided per file by which order keeps time moving forward', () => {
  // read as d/m these go Jan 2, Feb 1, Mar 1; as m/d they would be Feb 1, Jan 2 (backwards)
  const r = parseExport('02/01/2024 10:00 - A: x\n01/02/2024 10:00 - A: y\n01/03/2024 10:00 - A: z')
  assert.equal(r.format?.dateOrder, 'dmy')
  assert.deepEqual(r.messages.map((m) => m.at.slice(0, 10)), ['2024-01-02', '2024-02-01', '2024-03-01'])
})

test('lines before the first message and impossible dates are reported with line numbers', () => {
  const r = parseExport('lixo no topo\n31/02/2024 10:00 - A: data impossível\ncontinuação perdida\n01/03/2024 10:00 - A: ok')
  assert.deepEqual(r.unparsed.map((u) => u.line), [1, 2, 3])
  assert.equal(r.messages.length, 1)
})

test('identical same-minute messages are kept as separate messages', () => {
  const r = parseExport('01/03/2024 10:00 - A: kkkk\n01/03/2024 10:00 - A: kkkk')
  assert.equal(r.messages.length, 2)
})
