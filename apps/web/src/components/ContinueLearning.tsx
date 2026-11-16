'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Section } from './Section';

interface Enrollment {
  courseId: string;
  progressPercent: number;
  course: { slug: string; title: string; instructor: { name: string } };
}

/** Unfinished enrollments, newest first. Refetched on navigation so progress stays current. */
function useInProgress(limit: number) {
  const { user, api } = useAuth();
  const pathname = usePathname();
  const [items, setItems] = useState<Enrollment[]>([]);
  useEffect(() => {
    if (!user) return setItems([]);
    api<Enrollment[]>('/me/enrollments')
      .then((list) => setItems(list.filter((e) => e.progressPercent < 100).slice(0, limit)))
      .catch(() => setItems([]));
  }, [user, api, pathname, limit]);
  return items;
}

/**
 * Shortcut back into unfinished courses. "section" is the Home page block; "compact" is the
 * short list inside the mobile menu drawer.
 */
export function ContinueLearning({ variant = 'section', onNavigate }: { variant?: 'section' | 'compact'; onNavigate?: () => void }) {
  const items = useInProgress(3);
  const pathname = usePathname();
  if (!items.length) return null;

  if (variant === 'compact') {
    return (
      <section aria-labelledby="drawer-continue-title">
        <h2 id="drawer-continue-title" className="drawer-heading">Continue learning</h2>
        <ul className="mini-courses">
          {items.map((e) => (
            <li key={e.courseId}>
              <Link
                href={`/learn/${e.course.slug}`}
                className="mini-course"
                aria-current={pathname === `/learn/${e.course.slug}` ? 'page' : undefined}
                onClick={onNavigate}
              >
                <span className="mini-course-title">{e.course.title}</span>
                <progress
                  className="course-progress"
                  max={100}
                  value={e.progressPercent}
                  aria-label={`${e.progressPercent} percent complete`}
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <Section id="continue" title="Continue learning" viewAll={{ href: '/my-courses', label: 'My learning' }}>
      <ul className="continue-grid">
        {items.map((e) => (
          <li key={e.courseId}>
            <div className="card continue-card">
              <h3>
                <Link href={`/courses/${e.course.slug}`}>{e.course.title}</Link>
              </h3>
              <span className="small muted">{e.course.instructor.name}</span>
              <div className="progress-row">
                <progress
                  className="course-progress"
                  max={100}
                  value={e.progressPercent}
                  aria-label={`${e.course.title} progress, ${e.progressPercent} percent`}
                />
                <span className="small muted" aria-hidden="true">{e.progressPercent}%</span>
              </div>
              <Link className="btn btn-sm" href={`/learn/${e.course.slug}`}>
                Continue<span className="sr-only"> {e.course.title}</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
