// recall-photo://foto/<file>: serves saved profile photos to the renderer, only from the photos
// folder and only plain file names, so no other path on disk can be reached through it.
import { net, protocol } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PHOTO_SCHEME } from './photoLinks.ts'
import { mediaSchemePrivileges } from '../media/mediaScheme.ts'

/** Must run before the app is ready. Electron takes one call for every privileged scheme, so the media one goes here too. */
export function registerPhotoScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: PHOTO_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }, mediaSchemePrivileges])
}

export function servePhotos(dir: string) {
  protocol.handle(PHOTO_SCHEME, (req) => {
    const file = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''))
    if (!/^[0-9a-f]{24}\.jpg$/.test(file)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(join(dir, file)).toString())
  })
}
