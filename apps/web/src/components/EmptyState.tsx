import type { ReactNode } from 'react';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false">
        <rect className="empty-art-bg" x="14" y="16" width="92" height="62" rx="8" />
        <rect className="empty-art-line strong" x="28" y="32" width="44" height="8" rx="4" />
        <rect className="empty-art-line" x="28" y="48" width="64" height="6" rx="3" />
        <rect className="empty-art-line" x="28" y="60" width="40" height="6" rx="3" />
      </svg>
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}
