import Link from 'next/link';
import { CourseCard, formatPrice, levelLabel } from '@/lib/api';
import { CourseCover } from './CourseCover';
import { EmptyState } from './EmptyState';

export function CourseGrid({ courses }: { courses: CourseCard[] }) {
  if (!courses.length) {
    return (
      <EmptyState title="No courses found">
        <p className="muted" style={{ margin: 0 }}>Try a different search or clear the filters.</p>
      </EmptyState>
    );
  }
  return (
    <div className="grid">
      {courses.map((c, i) => (
        <div key={c.id} className="card course-card reveal" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
          <div className="cover-wrap">
            <CourseCover title={c.title} thumbnailUrl={c.thumbnailUrl} />
          </div>
          <div className="card-body">
            {c.category && <span className="muted">{c.category.name}</span>}
            <h3>
              <Link href={`/courses/${c.slug}`}>{c.title}</Link>
            </h3>
            <span className="muted">{c.instructor.name}</span>
            <span className="muted">
              {c.ratingCount ? `★ ${c.ratingAvg.toFixed(1)} (${c.ratingCount})` : 'No ratings yet'}
            </span>
            <div className="tags">
              <span className="pill">{levelLabel(c.level)}</span>
              <span className="price">{formatPrice(c.pricePaise, c.currency)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
