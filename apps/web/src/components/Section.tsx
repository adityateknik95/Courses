import Link from 'next/link';
import type { ReactNode } from 'react';

/** A titled page section with an optional "View all" link on the right. */
export function Section(props: {
  id: string;
  title: string;
  viewAll?: { href: string; label?: string };
  children: ReactNode;
}) {
  const headingId = `${props.id}-title`;
  return (
    <section id={props.id} className="section" aria-labelledby={headingId}>
      <div className="section-header">
        <h2 id={headingId}>{props.title}</h2>
        {props.viewAll && (
          <Link className="section-link" href={props.viewAll.href}>
            {props.viewAll.label ?? 'View all'}
          </Link>
        )}
      </div>
      {props.children}
    </section>
  );
}
