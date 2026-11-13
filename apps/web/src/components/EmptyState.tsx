import type { ReactNode } from 'react';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false">
        <rect x="14" y="20" width="92" height="58" rx="10" fill="var(--accent-soft)" />
        <rect x="26" y="34" width="44" height="8" rx="4" fill="var(--accent)" opacity="0.7" />
        <rect x="26" y="50" width="66" height="6" rx="3" fill="var(--accent)" opacity="0.3" />
        <rect x="26" y="62" width="40" height="6" rx="3" fill="var(--accent)" opacity="0.3" />
        <circle cx="96" cy="22" r="12" fill="var(--mint)" />
        <path d="M90 22l4 4 8-8" fill="none" style={{ stroke: 'var(--mint-text)' }} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <strong>{title}</strong>
      {children}
    </div>
  );
}
