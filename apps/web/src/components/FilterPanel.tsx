'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Filter column on wide screens; a toggle that reveals it below 1024px. */
export function FilterPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="filters">
      <button
        type="button"
        className="btn btn-secondary filters-toggle"
        aria-expanded={open}
        aria-controls="filters-panel"
        onClick={() => setOpen((o) => !o)}
      >
        Filters
        <Icon name="chevronDown" className="icon-sm" />
      </button>
      <div id="filters-panel" className={`filters-panel${open ? ' open' : ''}`}>
        {children}
      </div>
    </div>
  );
}
