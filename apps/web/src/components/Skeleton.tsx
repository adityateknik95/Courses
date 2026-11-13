/** Placeholder blocks while content loads. Announced once to screen readers via role="status". */
export function Skeleton({ label, lines = 3 }: { label: string; lines?: number }) {
  return (
    <div role="status" className="skeleton-wrap">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" aria-hidden="true" style={{ width: `${92 - i * 18}%` }} />
      ))}
    </div>
  );
}
