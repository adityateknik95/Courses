/* Stroke icons. Always decorative: whatever they sit next to carries the visible text. */

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  explore: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z',
  learning: 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 5v15a2 2 0 002 2h13',
  certificate: 'M12 3a6 6 0 100 12 6 6 0 000-12zM8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7',
  teach: 'M3 4h18v12H3zM8 21l4-5 4 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  signout: 'M15 12H4M8 8l-4 4 4 4M14 4h5v16h-5',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  video: 'M4 6h11v12H4zM15 10l5-3v10l-5-3',
  article: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  quiz: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.2M12 17h.01',
  check: 'M5 12l5 5L20 7',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  chevronDown: 'M6 9l6 6 6-6',
  chevronLeft: 'M15 6l-6 6 6 6',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  plus: 'M12 5v14M5 12h14',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : 'icon'} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
