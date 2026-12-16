import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// file:// cannot load module scripts (origin null), so ship a classic script.
const classicScript = (): Plugin => ({
  name: 'classic-script',
  enforce: 'post',
  transformIndexHtml: (html) =>
    html
      .replace(/<script type="module" crossorigin/g, '<script defer')
      .replace(/ crossorigin/g, ''),
})

export default defineConfig({
  base: './',
  plugins: [react(), classicScript()],
  build: {
    modulePreload: false,
    assetsInlineLimit: 0,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
})
