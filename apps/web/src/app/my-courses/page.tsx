'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/Skeleton';
import { withNext } from '@/lib/api';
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

  if (!ready) return <Skeleton label="Loading your courses" />;
  if (!user) {
    return (
      <div className="card gate">
        <h1>My learning</h1>
        <p>Sign in to see your courses and certificates.</p>
        <div className="actions">
          <Link className="btn" href={withNext('/login', '/my-courses')}>Sign in</Link>
          <Link className="btn secondary" href={withNext('/register', '/my-courses')}>Create account</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1>My learning</h1>
      {items === null ? (
        <Skeleton label="Loading your courses" />
      ) : items.length === 0 ? (
        <div className="card gate">
          <p>You have not enrolled in any courses yet.</p>
          <div className="actions">
            <Link className="btn" href="/courses">Browse courses</Link>
          </div>
        </div>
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
