// Hand-drawn 20px line icons, 1.6 stroke, round caps. Add paths here; no icon font.
const paths = {
  plus: 'M10 4v12M4 10h12',
  minus: 'M4 10h12',
  close: 'M5 5l10 10M15 5L5 15',
  search: 'M8.8 15a6.2 6.2 0 1 0 0-12.4 6.2 6.2 0 0 0 0 12.4zM13.4 13.4l3.8 3.8',
  ask: 'M3.5 9.5c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6-2.9 6-6.5 6c-.9 0-1.7-.2-2.5-.5L4 16l.9-3c-.9-1-1.4-2.2-1.4-3.5z',
  chevronDown: 'M5.5 8l4.5 4.5L14.5 8',
  chevronRight: 'M8 5.5l4.5 4.5L8 14.5',
  fit: 'M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4',
  winMin: 'M5 10h10',
  winMax: 'M5.5 5.5h9v9h-9z',
  winClose: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
  merge: 'M5 4v3.5c0 2 1.5 3.5 5 3.5s5-1.5 5-3.5V4M10 11v5',
  lock: 'M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v7.5H5z',
} as const

export type IconName = keyof typeof paths

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  )
}
