import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Content-Security-Policy of the packaged app, added to index.html only by the build (the dev server
 * needs inline scripts and a websocket for hot reload). Profile photos and media come through the
 * app's own schemes; the orb lens draws a canvas into a data: image.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: recall-photo: recall-media:",
  "media-src 'self' blob: recall-media:",
  "font-src 'self' data:",
  "connect-src 'self' recall-photo: recall-media:",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "frame-src 'none'",
].join('; ')

const contentSecurityPolicy = (): Plugin => ({
  name: 'recall-csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
})

export default defineConfig({
  main: {
    build: { externalizeDeps: true },
  },
  preload: {
    // Sandboxed preloads must be CommonJS.
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: {
    // 5173 belongs to the v2 mock dev server.
    server: { port: 5174, strictPort: true },
    plugins: [react(), contentSecurityPolicy()],
  },
})
