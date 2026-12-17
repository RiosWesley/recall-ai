// Development only: RECALL_PREVIEW_PHOTOS=1 on an unpackaged app (index.ts checks both). Gives a few
// people and one group of a synthetic data folder profile pictures, so the orbs can be looked at
// without pairing an account. The pictures are drawn here pixel by pixel (sky, sun and hills in each
// person's own colours): no one's face, nothing downloaded. One person gets a picture whose file is
// missing, to see the orb fall back to its silk. Writes into the data folder it is pointed at: never
// point it at real data.
import { nativeImage } from 'electron'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '../../core/db/open.ts'
import { ensureSyncSchema } from '../../core/sync/schema.ts'
import { photoFile } from '../../core/sync/photos.ts'

const SIZE = 192
type Rgb = [number, number, number]
const PALETTES: [Rgb, Rgb, Rgb, Rgb][] = [
  // sky top, sky bottom, sun, hills
  [[70, 110, 160], [236, 190, 150], [255, 236, 190], [52, 74, 70]],
  [[38, 52, 92], [196, 120, 140], [255, 210, 170], [40, 34, 56]],
  [[120, 170, 200], [220, 232, 236], [255, 250, 230], [86, 120, 80]],
  [[160, 90, 70], [240, 200, 120], [255, 244, 210], [90, 60, 50]],
  [[60, 120, 110], [200, 220, 190], [250, 250, 220], [40, 80, 70]],
]

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as Rgb

/** A small landscape as a JPEG: a sky gradient, a sun and two rows of hills. */
function landscape(seed: number): Buffer {
  const [top, bottom, sun, hill] = PALETTES[seed % PALETTES.length]
  const px = Buffer.alloc(SIZE * SIZE * 4)
  const sunX = SIZE * (0.3 + 0.4 * ((seed * 37) % 10) / 10)
  const sunY = SIZE * 0.42
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let c = mix(top, bottom, y / SIZE)
      const d = Math.hypot(x - sunX, y - sunY)
      if (d < SIZE * 0.13) c = sun
      else if (d < SIZE * 0.22) c = mix(sun, c, (d - SIZE * 0.13) / (SIZE * 0.09))
      const far = SIZE * (0.62 + 0.05 * Math.sin(x / 23 + seed))
      const near = SIZE * (0.74 + 0.06 * Math.sin(x / 31 + seed * 2))
      if (y > far) c = mix(hill, c, 0.45)
      if (y > near) c = hill
      const i = (y * SIZE + x) * 4
      // BGRA, the order nativeImage takes on every platform this runs on
      px[i] = c[2]
      px[i + 1] = c[1]
      px[i + 2] = c[0]
      px[i + 3] = 255
    }
  }
  return nativeImage.createFromBitmap(px, { width: SIZE, height: SIZE }).toJPEG(88)
}

export function seedPreviewPhotos(db: Db, dir: string) {
  ensureSyncSchema(db)
  mkdirSync(dir, { recursive: true })
  // the people who wrote most (one participant each), and the largest group
  const people = db
    .prepare(
      `SELECT v.participant_id, v.chat_id FROM participant_person v
       WHERE v.is_self = 0 ORDER BY (SELECT count(*) FROM messages m WHERE m.participant_id = v.participant_id) DESC LIMIT 5`,
    )
    .all() as { participant_id: number; chat_id: number }[]
  const group = db.prepare("SELECT c.id FROM chats c WHERE c.kind = 'group' ORDER BY (SELECT count(*) FROM messages m WHERE m.chat_id = c.id) DESC LIMIT 1").pluck().get() as number | undefined
  const contact = db.prepare('INSERT OR REPLACE INTO sync_contacts (jid, name, photo_path, photo_checked_at) VALUES (?, NULL, ?, ?)')
  const link = db.prepare('INSERT OR IGNORE INTO sync_participants (chat_id, jid, participant_id) VALUES (?, ?, ?)')
  const now = Math.floor(Date.now() / 1000)
  db.transaction(() => {
    people.forEach((p, i) => {
      const jid = `preview-foto-${i}@s.whatsapp.net`
      const file = photoFile(jid)
      // the last one points at a file that is not there: its orb keeps the silk
      if (i < people.length - 1) writeFileSync(join(dir, file), landscape(i))
      else rmSync(join(dir, file), { force: true })
      contact.run(jid, file, now)
      link.run(p.chat_id, jid, p.participant_id)
    })
    if (group !== undefined) {
      const jid = 'preview-foto-grupo@g.us'
      const file = photoFile(jid)
      writeFileSync(join(dir, file), landscape(7))
      db.prepare("INSERT OR IGNORE INTO sync_chats (jid, name, kind, selected, chat_id, photo_path) VALUES (?, NULL, 'group', 0, ?, ?)").run(jid, group, file)
    }
  })()
}
