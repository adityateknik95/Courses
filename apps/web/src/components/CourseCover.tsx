/* Decorative cover art. Uses the course thumbnail when there is one, otherwise draws a
   pattern seeded from the title so every course looks different but stable.
   Violet is the only brand colour, so every palette is a mix of the theme's violets
   (they also flip correctly in dark mode). */
const mix = (a: string, b: string, pct: number) => `color-mix(in srgb, var(${a}) ${pct}%, var(${b}))`;
const PALETTES = [
  ['var(--accent)', 'var(--accent-soft-text)', 'var(--accent-soft)'],
  ['var(--accent-soft-text)', 'var(--accent)', 'var(--accent-soft)'],
  [mix('--accent', '--accent-soft', 65), 'var(--accent-soft-text)', 'var(--accent)'],
  ['var(--accent)', mix('--accent', '--accent-soft-text', 55), 'var(--accent-soft)'],
  [mix('--accent-soft-text', '--accent', 75), mix('--accent', '--accent-soft', 80), 'var(--accent-soft)'],
];
const ON_COVER = { fill: 'var(--accent-text)' };

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function CourseCover({ title, thumbnailUrl }: { title: string; thumbnailUrl?: string | null }) {
  if (thumbnailUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="cover" src={thumbnailUrl} alt="" loading="lazy" />;
  }
  const h = hash(title);
  const [a, b, c] = PALETTES[h % PALETTES.length];
  const id = `g${h}`;
  const initial = (title.trim()[0] ?? 'C').toUpperCase();
  const x1 = 40 + (h % 120);
  const y1 = 20 + ((h >> 3) % 80);
  const r1 = 50 + ((h >> 5) % 40);
  const x2 = 200 + ((h >> 7) % 120);
  const y2 = 60 + ((h >> 9) % 80);
  return (
    <svg className="cover" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: a }} />
          <stop offset="1" style={{ stopColor: b }} />
        </linearGradient>
      </defs>
      <rect width="400" height="225" fill={`url(#${id})`} />
      <circle cx={x1} cy={y1} r={r1} style={{ fill: c }} opacity="0.35" />
      <circle cx={x2} cy={y2} r={r1 * 0.7} style={ON_COVER} opacity="0.18" />
      <path d={`M0 190 Q100 ${150 + (h % 30)} 200 185 T400 170 V225 H0Z`} style={ON_COVER} opacity="0.16" />
      <rect x="300" y="24" width="64" height="8" rx="4" style={ON_COVER} opacity="0.5" />
      <rect x="316" y="40" width="48" height="8" rx="4" style={ON_COVER} opacity="0.3" />
      <text x="32" y="150" fontSize="120" fontWeight="700" style={ON_COVER} opacity="0.9" fontFamily="system-ui, sans-serif">
        {initial}
      </text>
    </svg>
  );
}
