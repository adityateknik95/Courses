import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol>
        {items.map((c, i) => (
          <li key={i}>
            {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Page title block: optional breadcrumb, h1 with an optional badge beside it, description, actions. */
export function PageHeader(props: {
  title: ReactNode;
  breadcrumb?: Crumb[];
  eyebrow?: ReactNode;
  titleAside?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {props.breadcrumb && <Breadcrumb items={props.breadcrumb} />}
        {props.eyebrow && <p className="caption muted">{props.eyebrow}</p>}
        <div className="page-title-row">
          <h1>{props.title}</h1>
          {props.titleAside}
        </div>
        {props.description && <p className="page-description">{props.description}</p>}
      </div>
      {props.actions && <div className="page-header-actions">{props.actions}</div>}
    </header>
  );
}
