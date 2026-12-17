import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mapContent, MEDIA_PLACEHOLDER, STUB_REVOKE } from './content.ts'
import { toSyncMessage, wallClock, type JidBook } from './message.ts'
import { formatPhone, samePhone } from './names.ts'

test('content maps to the same kinds the export parser gives, and drops what nobody wrote', () => {
  assert.deepEqual(mapContent({ conversation: 'oi\r\ntudo bem?  ' }), { kind: 'text', mediaType: null, body: 'oi\ntudo bem?' })
  assert.deepEqual(mapContent({ ephemeralMessage: { message: { extendedTextMessage: { text: 'some em 7 dias' } } } }), { kind: 'text', mediaType: null, body: 'some em 7 dias' })
  assert.deepEqual(mapContent({ viewOnceMessageV2: { message: { imageMessage: {} } } }), { kind: 'media', mediaType: 'image', body: MEDIA_PLACEHOLDER })
  assert.deepEqual(mapContent({ imageMessage: { caption: 'praia' } }), { kind: 'media', mediaType: 'image', body: 'praia' })
  assert.equal(mapContent({ videoMessage: { gifPlayback: true } })?.mediaType, 'gif')
  assert.equal(mapContent({ documentWithCaptionMessage: { message: { documentMessage: { caption: 'contrato' } } } })?.body, 'contrato')
  assert.equal(mapContent({ locationMessage: { degreesLatitude: -23.5, degreesLongitude: -46.6 } })?.body, 'localização: https://maps.google.com/?q=-23.5,-46.6')
  assert.deepEqual(mapContent(null, STUB_REVOKE), { kind: 'deleted', mediaType: null, body: 'Mensagem apagada' })
  // reactions, edits and protocol traffic are not messages
  assert.equal(mapContent({ reactionMessage: { text: '❤' } }), null)
  assert.equal(mapContent({ protocolMessage: { type: 14 } }), null)
  assert.equal(mapContent({ conversation: '   ' }), null)
})

const book = (): JidBook & { pairs: Map<string, string> } => {
  const pairs = new Map<string, string>()
  return {
    pairs,
    learn: (a, b) => a && b && pairs.set(a.endsWith('@lid') ? a : b, a.endsWith('@lid') ? b : a),
    canonical: (j) => pairs.get(j) ?? j,
  }
}

test('a group message from a privacy id is filed under the phone number it carries', () => {
  const b = book()
  const m = toSyncMessage(
    {
      key: { remoteJid: '120363000000000001@g.us', id: 'ABC', fromMe: false, participant: '98765432101234@lid', participantAlt: '5511987654321:3@s.whatsapp.net' },
      messageTimestamp: { toNumber: () => 1709301600 },
      pushName: ' Ana ',
      message: { conversation: 'bom dia' },
    },
    b,
  )
  assert.equal(m?.chatJid, '120363000000000001@g.us')
  assert.equal(m?.senderJid, '5511987654321@s.whatsapp.net')
  assert.equal(m?.pushName, 'Ana')
  assert.equal(b.canonical('98765432101234@lid'), '5511987654321@s.whatsapp.net')
  // status updates and messages without content are skipped
  assert.equal(toSyncMessage({ key: { remoteJid: 'status@broadcast', id: 'X' }, messageTimestamp: 1, message: { conversation: 'oi' } }, b), null)
  assert.equal(toSyncMessage({ key: { remoteJid: '5511987654321@s.whatsapp.net', id: 'Y' }, messageTimestamp: 1, message: { reactionMessage: {} } }, b), null)
})

test('times become the wall-clock minute an export shows', () => {
  // 2024-03-01 13:00:42 UTC is 10:00 in Brasília
  assert.deepEqual(wallClock(Date.UTC(2024, 2, 1, 13, 0, 42) / 1000, -180), { at: '2024-03-01T10:00', sec: 42 })
  assert.deepEqual(wallClock(Date.UTC(2024, 2, 1, 2, 30) / 1000, -180), { at: '2024-02-29T23:30', sec: 0 })
})

test('Brazilian mobile numbers match with or without the added 9', () => {
  assert.ok(samePhone('+55 11 98765-4321', '551187654321'))
  assert.ok(samePhone('+55 11 98765-4321', '5511987654321'))
  assert.ok(!samePhone('+55 11 98765-4321', '+55 21 98765-4321'))
  assert.equal(formatPhone('5511987654321'), '+55 11 98765-4321')
  assert.equal(formatPhone('551134567890'), '+55 11 3456-7890')
})
