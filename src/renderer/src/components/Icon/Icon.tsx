// Hand-drawn 20px line icons, 1.6 stroke, round caps. Add paths here; no icon font.
const paths = {
  plus: 'M10 4v12M4 10h12',
  minus: 'M4 10h12',
  close: 'M5 5l10 10M15 5L5 15',
  search: 'M8.8 15a6.2 6.2 0 1 0 0-12.4 6.2 6.2 0 0 0 0 12.4zM13.4 13.4l3.8 3.8',
  // a spark, not a speech bubble: asking is the app answering, and the bubble already means a conversation
  ask: 'M8.5 3.5l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM15 12.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z',
  chevronDown: 'M5.5 8l4.5 4.5L14.5 8',
  chevronRight: 'M8 5.5l4.5 4.5L8 14.5',
  fit: 'M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4',
  winMin: 'M5 10h10',
  winMax: 'M5.5 5.5h9v9h-9z',
  winClose: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
  merge: 'M5 4v3.5c0 2 1.5 3.5 5 3.5s5-1.5 5-3.5V4M10 11v5',
  lock: 'M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v7.5H5z',
  home: 'M3.5 9.2L10 3.8l6.5 5.4V16a.5.5 0 0 1-.5.5h-3.6v-4.7H7.6v4.7H4a.5.5 0 0 1-.5-.5z',
  people: 'M4.4 6.7a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0-5.8 0M2.5 16.2c0-2.5 2.1-4.2 4.8-4.2s4.8 1.7 4.8 4.2M12.6 4.5a2.5 2.5 0 0 1 .6 4.9M14 12.2c2 .3 3.5 1.8 3.5 3.8',
  chats: 'M3.5 5.5A1.5 1.5 0 0 1 5 4h10a1.5 1.5 0 0 1 1.5 1.5V12a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H5A1.5 1.5 0 0 1 3.5 12z',
  timeline: 'M2.5 10h2.2M8.3 10h2.4M15.5 10h2M4.7 10a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M10.7 10a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0',
  layers: 'M10 3.5l6.5 3.5L10 10.5 3.5 7zM3.5 10.5L10 14l6.5-3.5M3.5 13.5L10 17l6.5-3.5',
  // two arrows chasing each other: kept in step
  sync: 'M15.6 8.2A5.8 5.8 0 0 0 5.2 6.4M4.4 11.8a5.8 5.8 0 0 0 10.4 1.8M5 3.4v3h3M15 16.6v-3h-3',
  sliders: 'M3.5 6h7M14.5 6h2M3.5 14h2M9.5 14h7M10.5 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5.5 14a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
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
