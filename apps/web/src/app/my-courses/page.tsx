'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';

interface Enrollment {
  courseId: string;
  progressPercent: number;
  course: { slug: string; title: string; instructor: { name: string } };
}

interface Certificate {
  id: string;
  verifyCode: string;
  course: { title: string };
}

export default function MyCoursesPage() {
  const { user, ready, api } = useAuth();
  const [items, setItems] = useState<Enrollment[] | null>(null);
  const [certs, setCerts] = useState<Certificate[]>([]);

  useEffect(() => {
    if (!user) return;
    api<Enrollment[]>('/me/enrollments').then(setItems);
    api<Certificate[]>('/me/certificates').then(setCerts);
  }, [user, api]);

  if (!ready) return null;
  if (!user) return <p>Please <Link href="/login?next=/my-courses">log in</Link>.</p>;

  return (
    <>
      <h1>My learning</h1>
      {items === null ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="muted">You haven&apos;t enrolled yet. <Link href="/courses">Browse courses</Link></p>
      ) : (
        <div className="grid">
          {items.map((e) => (
            <div key={e.courseId} className="card">
              <h3><Link href={`/courses/${e.course.slug}`}>{e.course.title}</Link></h3>
              <span className="muted">{e.course.instructor.name}</span>
              <progress
                className="course-progress"
                max={100}
                value={e.progressPercent}
                aria-label={`Course progress, ${e.progressPercent} percent`}
              />
              <span className="muted" aria-hidden="true">{e.progressPercent}% complete</span>
              <Link className="btn" href={`/learn/${e.course.slug}`}>Continue</Link>
            </div>
          ))}
        </div>
      )}
      {certs.length > 0 && (
        <>
          <h2>Certificates</h2>
          <ul>
            {certs.map((c) => (
              <li key={c.id}>
                {c.course.title}: <Link href={`/verify/${c.verifyCode}`}>{c.verifyCode}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
