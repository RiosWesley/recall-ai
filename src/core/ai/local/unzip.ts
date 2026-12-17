// Extracts a zip to a folder, streaming each entry so a 500 MB DLL never sits in memory.
// Reuses the central-directory reader of the importer.
import { closeSync, createReadStream, createWriteStream, mkdirSync, openSync, readSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createInflateRaw } from 'node:zlib'
import { listZip } from '../../import/zip.ts'

export async function unzip(zipPath: string, destDir: string): Promise<string[]> {
  const fd = openSync(zipPath, 'r')
  const written: string[] = []
  try {
    for (const e of listZip(fd)) {
      if (e.name.endsWith('/')) continue
      // never write outside the destination, whatever the archive says
      const target = normalize(join(destDir, e.name))
      if (!target.startsWith(normalize(destDir) + sep)) throw new Error(`entrada de zip fora da pasta: ${e.name}`)
      const local = Buffer.alloc(30)
      readSync(fd, local, 0, 30, e.localOffset)
      if (local.readUInt32LE(0) !== 0x04034b50) throw new Error(`bad local header for ${e.name}`)
      const start = e.localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28)
      mkdirSync(dirname(target), { recursive: true })
      const src = createReadStream(zipPath, { start, end: start + e.compressedSize - 1 })
      if (e.compressedSize === 0) createWriteStream(target).end()
      else if (e.method === 0) await pipeline(src, createWriteStream(target))
      else if (e.method === 8) await pipeline(src, createInflateRaw(), createWriteStream(target))
      else throw new Error(`unsupported zip compression method ${e.method}`)
      written.push(target)
    }
  } finally {
    closeSync(fd)
  }
  return written
}
