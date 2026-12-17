// Downloads one file to disk with progress, resuming a partial download, and keeps it only if
// its size and SHA-256 match what the catalog expects.
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync, statfsSync } from 'node:fs'
import { dirname } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { RemoteFile } from './catalog.ts'

export interface Progress {
  /** what is being fetched, for the screen ("LFM2.5 1.2B Instruct") */
  label: string
  done: number
  total: number
}
export type OnProgress = (p: Progress) => void

const GB = 1e9

/** Bytes free on the disk holding `path` (or its nearest existing parent). */
export function freeBytes(path: string): number {
  let dir = path
  while (!existsSync(dir) && dirname(dir) !== dir) dir = dirname(dir)
  const s = statfsSync(dir)
  return s.bavail * s.bsize
}

/** Refuses to start when the disk would be left with less than `reserve` bytes. */
export function assertSpace(path: string, need: number, reserve = 2 * GB) {
  const free = freeBytes(path)
  if (free - need < reserve)
    throw new Error(`Espaço insuficiente no disco: o download precisa de ${(need / GB).toFixed(1)} GB e há ${(free / GB).toFixed(1)} GB livres.`)
}

/** The hash of the bytes already on disk, left open for the rest (piping into it would finish it). */
async function hashOf(path: string): Promise<ReturnType<typeof createHash>> {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(path)) h.update(chunk as Buffer)
  return h
}

/** Downloads `file` to `dest`. A `.part` file left by an interrupted run is continued. */
export async function download(file: RemoteFile, dest: string, label: string, onProgress?: OnProgress, signal?: AbortSignal): Promise<void> {
  if (existsSync(dest) && statSync(dest).size === file.size) return
  mkdirSync(dirname(dest), { recursive: true })
  const part = `${dest}.part`
  let have = existsSync(part) ? statSync(part).size : 0
  if (have > file.size) (rmSync(part), (have = 0))
  assertSpace(dest, file.size - have)

  // the hash covers the bytes already on disk, then each new chunk as it arrives
  const hash = have ? await hashOf(part) : createHash('sha256')
  const res = await fetch(file.url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal, redirect: 'follow' })
  if (have && res.status !== 206) {
    // the server ignored the range: start over
    rmSync(part)
    return download(file, dest, label, onProgress, signal)
  }
  if (!res.ok || !res.body) throw new Error(`Falha ao baixar ${label} (HTTP ${res.status}).`)

  let done = have
  let last = 0
  const out = createWriteStream(part, { flags: have ? 'a' : 'w' })
  const body = Readable.fromWeb(res.body as import('node:stream/web').ReadableStream<Uint8Array>)
  body.on('data', (chunk: Buffer) => {
    hash.update(chunk)
    done += chunk.length
    const now = Date.now()
    if (now - last > 250) ((last = now), onProgress?.({ label, done, total: file.size }))
  })
  await pipeline(body, out, { signal })
  onProgress?.({ label, done, total: file.size })

  const digest = hash.digest('hex')
  if (done !== file.size || digest !== file.sha256) {
    rmSync(part, { force: true })
    throw new Error(`O arquivo de ${label} chegou diferente do esperado (tamanho ou soma de verificação). Tente de novo.`)
  }
  renameSync(part, dest)
}
