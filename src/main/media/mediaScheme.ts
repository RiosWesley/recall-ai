// recall-media://arquivo/<sha256>.<ext>: serves stored media files (src/core/media/store.ts) to the
// renderer, for the thumbnail and the players in the reader. Only a hash and a known extension are
// accepted, so no other file on disk can be reached through it.
import { net, protocol } from 'electron'
import { pathToFileURL } from 'node:url'
import { mediaPath } from '../../core/media/store.ts'
import { typeOfExt } from '../../core/media/attachments.ts'
import { MEDIA_SCHEME } from './uiMedia.ts'

/** Privileges for registerSchemesAsPrivileged (one call for every scheme, before ready). */
export const mediaSchemePrivileges = { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }

export function serveMedia() {
  protocol.handle(MEDIA_SCHEME, (req) => {
    const m = /^\/([0-9a-f]{64})\.([a-z0-9]{2,5})$/.exec(new URL(req.url).pathname)
    if (!m || !typeOfExt(m[2])) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(mediaPath(m[1], m[2])).toString(), { headers: req.headers })
  })
}
