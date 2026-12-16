// Minimal zip reader: lists entries from the central directory and inflates one,
// reading only the bytes it needs (media exports can be large).
import { openSync, readSync, closeSync, fstatSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

export interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  size: number
  localOffset: number
}

function read(fd: number, pos: number, len: number): Buffer {
  const buf = Buffer.alloc(len)
  readSync(fd, buf, 0, len, pos)
  return buf
}

// ponytail: no zip64; WhatsApp chat zips over 4 GB fail with a clear error. Add zip64 records if that shows up.
export function listZip(fd: number): ZipEntry[] {
  const size = fstatSync(fd).size
  const tailLen = Math.min(size, 65_557)
  const tail = read(fd, size - tailLen, tailLen)
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (eocd < 0) throw new Error('not a zip file')
  const count = tail.readUInt16LE(eocd + 10)
  const cdSize = tail.readUInt32LE(eocd + 12)
  const cdOffset = tail.readUInt32LE(eocd + 16)
  if (cdOffset === 0xffffffff) throw new Error('zip64 archives are not supported yet')
  const cd = read(fd, cdOffset, cdSize)
  const entries: ZipEntry[] = []
  let p = 0
  for (let i = 0; i < count && cd.readUInt32LE(p) === 0x02014b50; i++) {
    const nameLen = cd.readUInt16LE(p + 28)
    entries.push({
      method: cd.readUInt16LE(p + 10),
      compressedSize: cd.readUInt32LE(p + 20),
      size: cd.readUInt32LE(p + 24),
      localOffset: cd.readUInt32LE(p + 42),
      name: cd.toString('utf8', p + 46, p + 46 + nameLen),
    })
    p += 46 + nameLen + cd.readUInt16LE(p + 30) + cd.readUInt16LE(p + 32)
  }
  return entries
}

export function readZipEntry(fd: number, e: ZipEntry): Buffer {
  const local = read(fd, e.localOffset, 30)
  if (local.readUInt32LE(0) !== 0x04034b50) throw new Error(`bad local header for ${e.name}`)
  const start = e.localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28)
  const data = read(fd, start, e.compressedSize)
  if (e.method === 0) return data
  if (e.method === 8) return inflateRawSync(data)
  throw new Error(`unsupported zip compression method ${e.method}`)
}

/** Opens a zip, runs `fn`, always closes. */
export function withZip<T>(path: string, fn: (fd: number, entries: ZipEntry[]) => T): T {
  const fd = openSync(path, 'r')
  try {
    return fn(fd, listZip(fd))
  } finally {
    closeSync(fd)
  }
}
