// How much processing a conversation will cost and how long it will take, per engine mode, as ranges.
// Pure: Importar and Processamento compute with it, the main process feeds it the person's own
// usage so it corrects itself, and the tests check the maths.
//
// Measured rates and where they come from (one place; change them here when a new measurement lands):
// - Gemini cloud ('nuvem'): US$ 0,146 per 1.000 messages for facts, summaries and profiles, US$ 0,005
//   for the search vectors, about 900 messages per minute. docs/motor-openrouter.md, "Custo" and
//   "Velocidade", 17.675 real messages, 2026-12-17; cost estimated from tokens at list price.
// - 'misto': the same Gemini work on the Flex tier, half the price (prices.ts); about 530 messages
//   per minute (docs/motor-local.md); vectors made here.
// - 'economico' (DeepSeek V4.1 Flash via OpenRouter): US$ 0,025 to 0,047 per 1.000 messages, the
//   two full runs as OpenRouter billed them; about 270 to 530 messages per minute.
//   docs/motor-openrouter.md. Vectors made here.
// - 'local': no cost; about 450 messages per minute on an RTX 3070 (docs/motor-local.md). Another
//   card can be much slower or faster.
// - Media in the cloud: about US$ 0,001 per minute of audio and US$ 0,0005 per image (docs/midia.md),
//   half on Flex; about 1 to 2 s per file read here.
// Where the source gives one number, the range is that number +-20%: one run of three chats is not
// enough to promise better. Gemini's list price doubles on 2027-01-01 (src/core/ai/prices.ts).
import { PRICES } from '../core/ai/prices.ts'
import type { EngineMode } from '../core/ai/modeIds.ts'

export interface Range {
  lo: number
  hi: number
}

export interface ModeRates {
  /** dollars per 1.000 messages for facts, events, summaries and profiles */
  readUsd: Range
  /** dollars per 1.000 messages for the search vectors */
  embedUsd: number
  /** messages per minute through the whole processing of a chat */
  perMinute: Range
  /** 'medido': the measurements above; 'seu-uso': corrected from this computer's own records */
  basis: 'medido' | 'seu-uso'
}

const around = (v: number, spread = 0.2): Range => ({ lo: v * (1 - spread), hi: v * (1 + spread) })

/** Measured at Gemini's 2026 price; see geminiFactor for later dates. */
export const MEASURED: Record<EngineMode, ModeRates> = {
  economico: { readUsd: { lo: 0.025, hi: 0.047 }, embedUsd: 0, perMinute: { lo: 270, hi: 530 }, basis: 'medido' },
  nuvem: { readUsd: around(0.146), embedUsd: 0.005, perMinute: around(900), basis: 'medido' },
  misto: { readUsd: around(0.146 / 2), embedUsd: 0, perMinute: around(530), basis: 'medido' },
  local: { readUsd: { lo: 0, hi: 0 }, embedUsd: 0, perMinute: around(450), basis: 'medido' },
}

/** One media file of unknown kind: an image (US$ 0,0005) up to a voice note of a minute or two (US$ 0,001 per minute). */
export const MEDIA_USD: Range = { lo: 0.0005, hi: 0.002 }
/** seconds per media file: in the cloud several are read at once; here one model reads them */
export const MEDIA_SECONDS = { nuvem: { lo: 0.3, hi: 1.2 }, local: { lo: 1, hi: 2.5 } }
/**
 * Vectors alone (after a mode switch the search is redone): not measured on its own; a rough
 * guess well above the full-processing rate, since it is one small call per batch of passages.
 */
export const EMBED_PER_MINUTE: Range = { lo: 3000, hi: 12000 }

const GEMINI_MEASURED_ON = '2026-12-17'

/** How much Gemini's text price on `day` is over the price the measurements were made at (2 from 2027). */
export function geminiFactor(day: string): number {
  const at = (d: string) => PRICES['gemini-3.8-flash'].findLast((p) => p.from <= d)!.output
  return at(day) / at(GEMINI_MEASURED_ON)
}

/** The day Gemini's price changes next, if it is after `day`. */
export const geminiRiseAfter = (day: string): string | null => PRICES['gemini-3.8-flash'].find((p) => p.from > day)?.from ?? null

/** What is left to do. */
export interface WorkLeft {
  /** messages still to be read (facts, summaries, profiles) */
  messages: number
  /** messages whose search vectors are still to be made */
  embedMessages: number
  /** audio, photo and video files still to be read */
  mediaFiles: number
}

/** Who can read media now: the local reader is installed, a Gemini key is set. */
export interface MediaSituation {
  reader: boolean
  geminiKey: boolean
}

/** Where media is read in a mode, as far as cost goes; 'espera': it waits for the reader (economico without it nor a Gemini key). */
export function mediaPlace(mode: EngineMode, m: MediaSituation): 'nuvem' | 'flex' | 'local' | 'espera' {
  if (mode === 'nuvem') return 'nuvem'
  if (mode === 'misto') return 'flex'
  if (mode === 'local') return m.reader ? 'local' : 'espera'
  return m.reader ? 'local' : m.geminiKey ? 'flex' : 'espera'
}

export interface Estimate {
  usd: Range
  minutes: Range
  /** media files waiting for the reader: not in the numbers above */
  mediaWaiting: number
  /** Gemini's price goes up on this day, after today: the estimate uses today's price */
  priceRise: string | null
  basis: ModeRates['basis']
}

const add = (a: Range, b: Range): Range => ({ lo: a.lo + b.lo, hi: a.hi + b.hi })
const scale = (r: Range, k: number): Range => ({ lo: r.lo * k, hi: r.hi * k })
/** n items at a rate per minute: the slow end of the rate gives the long end of the time */
const minutesAt = (n: number, perMinute: Range): Range => (n > 0 ? { lo: n / perMinute.hi, hi: n / perMinute.lo } : { lo: 0, hi: 0 })

/** Cost and time to finish `work` in `mode`, at `rates` (MEASURED or corrected), on local day `today`. */
export function estimate(mode: EngineMode, work: WorkLeft, rates: ModeRates, media: MediaSituation, today: string): Estimate {
  const gemini = mode === 'nuvem' || mode === 'misto'
  // the person's own records already carry the price of their day
  const factor = gemini && rates.basis === 'medido' ? geminiFactor(today) : 1
  let usd = scale(rates.readUsd, (work.messages / 1000) * factor)
  usd = add(usd, scale({ lo: rates.embedUsd, hi: rates.embedUsd }, work.embedMessages / 1000))
  // vectors run inside the full processing; alone (nothing left to read) they take their own time
  let minutes = work.messages > 0 ? minutesAt(work.messages, rates.perMinute) : minutesAt(work.embedMessages, EMBED_PER_MINUTE)

  const place = mediaPlace(mode, media)
  if (work.mediaFiles > 0 && place !== 'espera') {
    if (place !== 'local') usd = add(usd, scale(MEDIA_USD, work.mediaFiles * (place === 'flex' ? 0.5 : 1)))
    minutes = add(minutes, scale(place === 'local' ? MEDIA_SECONDS.local : MEDIA_SECONDS.nuvem, work.mediaFiles / 60))
  }
  const rise = gemini || (place === 'flex' && work.mediaFiles > 0) ? geminiRiseAfter(today) : null
  return { usd, minutes, mediaWaiting: place === 'espera' ? work.mediaFiles : 0, priceRise: rise, basis: rates.basis }
}

/** What this computer's records say about one family of models (by stored model id). */
export interface Observation {
  family: 'gemini' | 'openrouter' | 'local'
  /** messages of the chats this family has read (they have summaries by it) */
  messages: number
  /** dollars recorded for its facts, summaries and profiles */
  readUsd: number
  /** minutes it was busy reading (activeMinutes over its calls) */
  minutes: number
}

/** Below this, the person's own numbers are too few to trust over the measurements. */
export const MIN_OBSERVED_MESSAGES = 2000
const MIN_OBSERVED_MINUTES = 3

/**
 * Minutes of work in a list of call times (ms, any order): gaps longer than `idleMs` are pauses
 * between sessions, not work, and count as `idleMs`.
 */
export function activeMinutes(times: number[], idleMs = 120_000): number {
  const t = [...times].sort((a, b) => a - b)
  let ms = 0
  for (let i = 1; i < t.length; i++) ms += Math.min(t[i] - t[i - 1], idleMs)
  return ms / 60_000
}

const FAMILY_OF: Record<EngineMode, Observation['family']> = { economico: 'openrouter', nuvem: 'gemini', misto: 'gemini', local: 'local' }

/**
 * The rates for each mode, corrected by this computer's records where there are enough of them.
 * Gemini records belong to the mode in use when it is 'misto' (Flex prices, slower), else to
 * 'nuvem'; the other Gemini mode then gets the cost by the Flex factor and keeps its measured speed.
 */
export function correctedRates(observations: Observation[], current: EngineMode): Record<EngineMode, ModeRates> {
  const out = structuredClone(MEASURED)
  const geminiMode: EngineMode = current === 'misto' ? 'misto' : 'nuvem'
  for (const mode of Object.keys(out) as EngineMode[]) {
    const fam = FAMILY_OF[mode]
    const o = observations.find((x) => x.family === fam)
    if (!o || o.messages < MIN_OBSERVED_MESSAGES) continue
    const own = fam !== 'gemini' || mode === geminiMode
    // local work costs nothing whatever the records say; Gemini's other mode is half or double
    if (fam !== 'local') out[mode].readUsd = around(((o.readUsd / o.messages) * 1000) * (own ? 1 : mode === 'misto' ? 0.5 : 2))
    if (own && o.minutes >= MIN_OBSERVED_MINUTES) out[mode].perMinute = around(o.messages / o.minutes)
    out[mode].basis = 'seu-uso'
  }
  return out
}

/** A chat's job as far as the estimate cares. */
export interface JobProgress {
  kind: string
  status: string
  done: number
  total: number
}

/** The share of a job still to do: all of it until it has counted its units. */
const left = (j: JobProgress | undefined) => (!j || j.status === 'done' ? 0 : j.total > 0 ? Math.max(0, 1 - j.done / j.total) : 1)

/**
 * What a chat still has to do, from its jobs: reading follows the furthest-behind of facts and
 * summaries; vectors follow their own job; media counts its files. Null when nothing is left.
 */
export function workLeftOf(jobs: JobProgress[], messages: number, mediaFiles: number): WorkLeft | null {
  const of = (kind: string) => jobs.find((j) => j.kind === kind)
  const read = Math.max(left(of('extract')), left(of('summarize')))
  const work = {
    messages: Math.round(messages * read),
    embedMessages: Math.round(messages * left(of('embed'))),
    mediaFiles: left(of('media')) > 0 ? mediaFiles : 0,
  }
  return work.messages || work.embedMessages || work.mediaFiles ? work : null
}
