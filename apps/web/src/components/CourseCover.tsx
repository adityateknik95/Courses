/* Decorative cover art. Uses the course thumbnail when there is one, otherwise draws a flat
   cover seeded from the title so every course looks different but stable. Colours come from
   the --cover-* tokens through the cover-tone-N classes. */
const TONES = 5;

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
  const initial = (title.trim()[0] ?? 'C').toUpperCase();
  const cx = 260 + (h % 100);
  const cy = 40 + ((h >> 3) % 120);
  const r = 90 + ((h >> 5) % 50);
  return (
    <svg
      className={`cover cover-tone-${h % TONES}`}
      viewBox="0 0 400 225"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="cover-bg" width="400" height="225" />
      <circle className="cover-shape" cx={cx} cy={cy} r={r} />
      <circle className="cover-shape" cx={cx} cy={cy} r={r * 0.6} />
      <rect className="cover-mark" x="32" y="32" width="56" height="6" rx="3" />
      <text className="cover-initial" x="32" y="176" fontSize="104" fontWeight="700" fontFamily="system-ui, sans-serif">
        {initial}
      </text>
    </svg>
  );
}
