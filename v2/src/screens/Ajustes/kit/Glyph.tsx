// Extra 20px line icons for Importar, Processamento and Ajustes, drawn in the same
// style as components/Icon (1.6 stroke, round caps). Kept here because Icon is shared.
const paths = {
  upload: 'M10 13V3.5M6 7.5l4-4 4 4M3.5 12.5v3a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-3',
  file: 'M5.5 2.5h6l3.5 3.5v11.5h-9.5zM11.5 2.5V6H15',
  check: 'M4.5 10.5l3.5 3.5 7.5-8',
  pause: 'M7.5 5v10M12.5 5v10',
  play: 'M6.5 4.5l9 5.5-9 5.5z',
  retry: 'M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.5 3.5v3.2h-3.2',
  warn: 'M10 3l7.5 13.5h-15zM10 8.5v3.5M10 14.2v.1',
  folder: 'M2.5 5.5a1 1 0 0 1 1-1h4l1.5 2h7.5a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z',
  phone: 'M6.5 2.5h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9 15h2',
  chip: 'M6 6h8v8H6zM8 3v3M12 3v3M8 14v3M12 14v3M3 8h3M3 12h3M14 8h3M14 12h3',
  cloud: 'M6 15.5h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1A3 3 0 0 0 6 15.5z',
  server: 'M3.5 4.5h13v4.5h-13zM3.5 11h13v4.5h-13zM6.5 6.75h.1M6.5 13.25h.1',
  download: 'M10 3.5V13M6 9l4 4 4-4M3.5 16.5h13',
  trash: 'M4 5.5h12M8 5.5V3.5h4v2M5.5 5.5l.8 11h7.4l.8-11',
  close: 'M5 5l10 10M15 5L5 15',
  chevronDown: 'M5.5 8l4.5 4.5L14.5 8',
} as const

export type GlyphName = keyof typeof paths

export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  )
}
