import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { download } from './download.ts'

test('a cancelled download continues from the bytes on disk and still checks the whole file', async () => {
  const size = 3 << 20
  const data = randomBytes(size)
  const sha256 = createHash('sha256').update(data).digest('hex')
  const ranges: number[] = []
  // sends 128 KB every 40 ms (progress is reported every 250 ms), slowly enough for the cancel to land half way; honours Range
  const server = createServer((req, res) => {
    const from = Number(/bytes=(\d+)-/.exec(req.headers.range ?? '')?.[1] ?? 0)
    ranges.push(from)
    res.writeHead(from ? 206 : 200, { 'content-length': size - from })
    let at = from
    const send = () => {
      if (at >= size || res.destroyed) return void res.end()
      res.write(data.subarray(at, (at += 1 << 17)))
      setTimeout(send, 40)
    }
    send()
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/model.gguf`
  const dir = mkdtempSync(join(tmpdir(), 'recall-dl-'))
  const dest = join(dir, 'model.gguf')
  try {
    const stop = new AbortController()
    await assert.rejects(download({ url, size, sha256 }, dest, 'teste', (p) => p.done > size / 3 && stop.abort(), stop.signal))
    const kept = statSync(`${dest}.part`).size
    assert.ok(kept > 0 && kept < size)

    await download({ url, size, sha256 }, dest, 'teste')
    assert.equal(ranges.at(-1), kept, 'the second request starts where the first stopped')
    assert.ok(readFileSync(dest).equals(data))
    assert.equal(existsSync(`${dest}.part`), false)
  } finally {
    server.closeAllConnections()
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
