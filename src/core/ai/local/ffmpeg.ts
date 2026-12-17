// ffmpeg for the local media reader: voice notes become the 16 kHz mono WAV the local model hears, cut
// in 30 s pieces (longer clips made it invent words, measured in eval/media.ts), and videos give their
// sound and a few frames. The app's own copy (installFfmpeg) is used first, then one on PATH.
import { execFile } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EngineError, MissingToolError } from '../engine.ts'
import { installedFfmpeg } from './install.ts'

const run = (exe: string, args: string[]) =>
  new Promise<{ code: number; stderr: string }>((ok) => {
    execFile(exe, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024 }, (err, _stdout, stderr) => ok({ code: err ? ((err as { code?: number }).code ?? 1) : 0, stderr: String(stderr) }))
  })

let onPath: Promise<boolean> | null = null

/** The ffmpeg to use, or an error that makes the media job wait until one is installed. */
export async function ffmpeg(): Promise<string> {
  const own = installedFfmpeg()
  if (own) return own
  onPath ??= run('ffmpeg', ['-version']).then((r) => r.code === 0)
  if (await onPath) return 'ffmpeg'
  throw new MissingToolError('Esperando o ffmpeg para ler áudios e vídeos no computador (Ajustes > Motor de IA).')
}

async function inTemp<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'recall-midia-'))
  try {
    return await fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Seconds of a media file, from ffmpeg's own report; null when it cannot tell. */
export async function durationOf(file: string): Promise<number | null> {
  const { stderr } = await run(await ffmpeg(), ['-hide_banner', '-i', file])
  const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr)
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null
}

export const SEGMENT_SECONDS = 30
/** a cut looks for a pause from this far into the piece; without one it cuts at SEGMENT_SECONDS */
const EARLIEST_CUT = 15

/** Middles of the pauses in the sound, in seconds. */
async function pauses(exe: string, file: string): Promise<number[]> {
  const { stderr } = await run(exe, ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'silencedetect=noise=-35dB:d=0.3', '-f', 'null', '-'])
  const starts = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => +m[1])
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1])
  return ends.map((end, i) => (Math.max(0, starts[i] ?? end) + end) / 2)
}

/**
 * Where to cut a recording into pieces of at most SEGMENT_SECONDS: at the last pause inside each
 * piece, so no word is split in two (a split "novecentos" came back as "250"). Pure.
 */
export function cutPoints(pauseMiddles: number[], duration: number): number[] {
  const cuts: number[] = []
  let from = 0
  while (duration - from > SEGMENT_SECONDS) {
    const inside = pauseMiddles.filter((p) => p >= from + EARLIEST_CUT && p <= from + SEGMENT_SECONDS)
    from = inside.length ? inside.at(-1)! : from + SEGMENT_SECONDS
    cuts.push(+from.toFixed(2))
  }
  return cuts
}

/** The sound as 16 kHz mono WAV pieces, in order, at most `maxPieces`; empty when there is no sound track. */
export async function audioPieces(file: string, maxPieces: number): Promise<Buffer[]> {
  const exe = await ffmpeg()
  const duration = (await durationOf(file)) ?? 0
  const cuts = duration > SEGMENT_SECONDS ? cutPoints(await pauses(exe, file), duration).slice(0, maxPieces - 1) : []
  const limit = cuts.length === maxPieces - 1 ? ['-t', String(cuts.at(-1)! + SEGMENT_SECONDS)] : []
  const split = cuts.length ? ['-f', 'segment', '-segment_times', cuts.join(',')] : ['-f', 'segment', '-segment_time', String(SEGMENT_SECONDS)]
  return inTemp(async (dir) => {
    const r = await run(exe, ['-hide_banner', '-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', ...limit, ...split, join(dir, 'p%03d.wav')])
    const pieces = readdirSync(dir).filter((f) => f.endsWith('.wav')).sort()
    if (r.code !== 0 && !pieces.length) {
      if (/does not contain any stream|matches no streams/i.test(r.stderr)) return []
      throw new EngineError(`O ffmpeg não conseguiu ler o áudio: ${r.stderr.trim().slice(-200)}`, 'bad-output')
    }
    return pieces.map((f) => readFileSync(join(dir, f)))
  })
}

/** `count` frames spread over the video, as JPEG no wider than 768 px. */
export async function videoFrames(file: string, count: number): Promise<Buffer[]> {
  const exe = await ffmpeg()
  const seconds = (await durationOf(file)) ?? 1
  return inTemp(async (dir) => {
    const out: Buffer[] = []
    for (let i = 0; i < count; i++) {
      const at = ((i + 0.5) * seconds) / count
      const path = join(dir, `f${i}.jpg`)
      const r = await run(exe, ['-hide_banner', '-loglevel', 'error', '-ss', at.toFixed(2), '-i', file, '-frames:v', '1', '-vf', "scale='min(768,iw)':-2", '-q:v', '4', path])
      if (r.code === 0) out.push(readFileSync(path))
    }
    return out
  })
}

/** An image the local server cannot open (WebP, HEIC) as JPEG. */
export async function toJpeg(file: string): Promise<Buffer> {
  const exe = await ffmpeg()
  return inTemp(async (dir) => {
    const path = join(dir, 'i.jpg')
    const r = await run(exe, ['-hide_banner', '-loglevel', 'error', '-i', file, '-frames:v', '1', '-q:v', '3', path])
    if (r.code !== 0) throw new EngineError(`O ffmpeg não conseguiu abrir a imagem: ${r.stderr.trim().slice(-200)}`, 'bad-output')
    return readFileSync(path)
  })
}
