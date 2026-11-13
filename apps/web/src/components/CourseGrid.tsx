import Link from 'next/link';
import { CourseCard, formatPrice } from '@/lib/api';

export function CourseGrid({ courses }: { courses: CourseCard[] }) {
  if (!courses.length) return <p className="muted">No courses found.</p>;
  return (
    <div className="grid">
      {courses.map((c) => (
        <div key={c.id} className="card">
          <h3>
            <Link href={`/courses/${c.slug}`}>{c.title}</Link>
          </h3>
          <span className="muted">{c.instructor.name}</span>
          <span className="muted">
            {c.level.toLowerCase()} · {c.ratingCount ? `★ ${c.ratingAvg.toFixed(1)} (${c.ratingCount})` : 'No ratings yet'}
          </span>
          <span className="price">{formatPrice(c.pricePaise, c.currency)}</span>
        </div>
      ))}
    </div>
  );
}
