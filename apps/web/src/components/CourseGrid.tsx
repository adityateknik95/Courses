import Link from 'next/link';
import { CourseCard, formatPrice, levelLabel } from '@/lib/api';
import { Badge } from './Badge';
import { CourseCover } from './CourseCover';
import { EmptyState } from './EmptyState';

export function Rating({ avg, count }: { avg: number; count: number }) {
  if (!count) return <span className="small muted">No ratings yet</span>;
  return (
    <span className="rating small">
      <span className="rating-star" aria-hidden="true">★</span>
      <strong>{avg.toFixed(1)}</strong>
      <span className="muted">({count})</span>
      <span className="sr-only">
        {`rated ${avg.toFixed(1)} out of 5 from ${count} rating${count === 1 ? '' : 's'}`}
      </span>
    </span>
  );
}

export function CourseGrid({ courses }: { courses: CourseCard[] }) {
  if (!courses.length) {
    return (
      <EmptyState title="No courses found">
        <p className="muted">Try a different search or clear the filters.</p>
      </EmptyState>
    );
  }
  return (
    <ul className="course-grid">
      {courses.map((c) => (
        <li key={c.id}>
          <article className="course-card">
            <div className="course-card-cover">
              <CourseCover title={c.title} thumbnailUrl={c.thumbnailUrl} />
            </div>
            <div className="course-card-body">
              <span className="caption course-card-category">{c.category?.name}</span>
              <h3 className="course-card-title">
                <Link href={`/courses/${c.slug}`}>{c.title}</Link>
              </h3>
              <span className="small muted">{c.instructor.name}</span>
              <Rating avg={c.ratingAvg} count={c.ratingCount} />
              <div className="course-card-footer">
                <Badge>{levelLabel(c.level)}</Badge>
                <span className="course-price">{formatPrice(c.pricePaise, c.currency)}</span>
              </div>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
