import { test } from 'node:test'
import assert from 'node:assert/strict'
import makeWASocket, { initAuthCreds } from 'baileys'
import { READ_CALLS, readOnly } from './session.ts'

test('the socket keeps only the calls Recall reads with; every other call throws', () => {
  const noop = () => {}
  const logger = { level: 'silent', child: () => logger, trace: noop, debug: noop, info: noop, warn: noop, error: noop, fatal: noop }
  const sock = makeWASocket({ auth: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } }, autoConnect: false, logger })
  readOnly(sock)
  const calls = sock as unknown as Record<string, (...a: unknown[]) => unknown>
  // writes the old list missed: raw nodes and queries, media re-upload requests, contacts, privacy
  for (const name of ['sendMessage', 'sendReceipt', 'readMessages', 'sendPresenceUpdate', 'sendNode', 'query', 'updateMediaMessage', 'addOrEditContact', 'updateLastSeenPrivacy', 'sendPeerDataOperationMessage'])
    assert.throws(() => calls[name](), /só lê o WhatsApp/, name)
  for (const name of READ_CALLS) assert.equal(typeof calls[name], 'function')
  sock.end(undefined)
})
