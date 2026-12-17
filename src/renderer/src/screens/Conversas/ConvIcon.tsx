// Icons this screen needs that components/Icon lacks. Same grid: 20px, 1.6 stroke, round caps.
const paths = {
  back: 'M11.5 5.5L7 10l4.5 4.5',
  trash: 'M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6M8.7 8.8v4.4M11.3 8.8v4.4',
  reimport: 'M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.5 4v3h-3',
  summary: 'M4 6h12M4 10h8M4 14h10',
  stream: 'M4 5h12M4 8.5h12M4 12h12M4 15.5h7',
  doc: 'M6 3.5h5.5L15 7v9.5H6zM11.5 3.5V7H15',
  arrowUp: 'M10 15V5M5.5 9.5L10 5l4.5 4.5',
  arrowDown: 'M10 5v10M5.5 10.5L10 15l4.5-4.5',
  external: 'M8 5H5v10h10v-3M11 4h5v5M16 4l-7 7',
} as const

export type ConvIconName = keyof typeof paths

export function ConvIcon({ name, size = 20 }: { name: ConvIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  )
}
