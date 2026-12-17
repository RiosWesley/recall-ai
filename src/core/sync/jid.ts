// WhatsApp ids ("jids") without the library: "5511987654321@s.whatsapp.net" is a phone number,
// "123456789@lid" a privacy id that hides it, "...@g.us" a group. A ":12" after the user part is
// the device and is dropped.

export const PHONE_SERVER = 's.whatsapp.net'

/** Strips the device part and the old "c.us" server: the same person always gives the same jid. */
export function normalizeJid(jid: string | null | undefined): string | null {
  if (!jid) return null
  const at = jid.indexOf('@')
  if (at < 0) return null
  const user = jid.slice(0, at).split(':')[0]
  const server = jid.slice(at + 1)
  return `${user}@${server === 'c.us' ? PHONE_SERVER : server}`
}

export const isGroupJid = (jid: string) => jid.endsWith('@g.us')
export const isLidJid = (jid: string) => jid.endsWith('@lid')
export const isPhoneJid = (jid: string) => jid.endsWith(`@${PHONE_SERVER}`)

/** Status updates, broadcast lists, channels and the like: never conversations to keep. */
export const isIgnoredJid = (jid: string) => /@(broadcast|newsletter|call|bot)$/.test(jid) || jid === 'status@broadcast'

/** Digits of a phone jid, or null for groups and lids. */
export const phoneOfJid = (jid: string | null | undefined) => (jid && isPhoneJid(jid) ? jid.slice(0, jid.indexOf('@')) : null)
