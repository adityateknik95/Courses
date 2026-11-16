import Link from 'next/link';

/** Page numbers to show: always the first and last, plus a window around the current page. */
function pageList(page: number, pages: number): (number | 'gap')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | 'gap')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) out.push('gap');
  for (let p = start; p <= end; p++) out.push(p);
  if (end < pages - 1) out.push('gap');
  out.push(pages);
  return out;
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="pagination">
      <ul>
        <li>
          {page > 1 ? (
            <Link className="btn btn-secondary btn-sm page-link" href={href(page - 1)}>Previous</Link>
          ) : (
            <span className="btn btn-secondary btn-sm page-link" aria-disabled="true">Previous</span>
          )}
        </li>
        {pageList(page, pages).map((p, i) =>
          p === 'gap' ? (
            <li key={`gap-${i}`} className="page-gap" aria-hidden="true">…</li>
          ) : (
            <li key={p}>
              <Link
                className="btn btn-secondary btn-sm page-link"
                href={href(p)}
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < pages ? (
            <Link className="btn btn-secondary btn-sm page-link" href={href(page + 1)}>Next</Link>
          ) : (
            <span className="btn btn-secondary btn-sm page-link" aria-disabled="true">Next</span>
          )}
        </li>
      </ul>
    </nav>
  );
}
