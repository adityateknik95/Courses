'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Skeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { formatPrice, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface MyCourse {
  id: string;
  slug: string;
  title: string;
  status: string;
  pricePaise: number;
  currency: string;
}

export default function InstructorPage() {
  const { user, ready, api } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<MyCourse[]>('/instructor/courses').then(setCourses), [api]);

  useEffect(() => {
    if (user && user.role !== 'LEARNER') load().catch((e) => setError(e.message));
  }, [user, load]);

  if (!ready) return <Skeleton label="Loading your courses" />;
  if (!user) {
    return (
      <div className="card gate">
        <h1>Teach on Courses</h1>
        <p>Sign in with an instructor account to manage your courses.</p>
        <div className="actions">
          <Link className="btn" href={withNext('/login', '/instructor')}>Sign in</Link>
        </div>
      </div>
    );
  }
  if (user.role === 'LEARNER') {
    return (
      <div className="card gate">
        <h1>Instructor accounts only</h1>
        <p>This area is for instructors. Create an instructor account to publish courses.</p>
      </div>
    );
  }

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const course = await api<{ id: string }>('/courses', {
        method: 'POST',
        body: JSON.stringify({ title: String(f.get('title')), pricePaise: 0 }),
      });
      router.push(`/instructor/${course.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Your courses</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {courses === null ? (
        <Skeleton label="Loading your courses" />
      ) : courses.length === 0 ? (
        <p className="muted">You have no courses yet. Create your first one below.</p>
      ) : (
        <div className="grid" style={{ marginBottom: 32 }}>
          {courses.map((c) => (
            <div key={c.id} className="card">
              <StatusBadge status={c.status} />
              <h3>{c.title}</h3>
              <span className="muted">{formatPrice(c.pricePaise, c.currency)}</span>
              <div className="actions">
                <Link className="btn" href={`/instructor/${c.id}`} aria-label={`Edit ${c.title}`}>
                  Edit
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <form className="stack" onSubmit={create}>
        <h2>New course</h2>
        <label className="field">
          Course title
          <input name="title" minLength={3} maxLength={150} required />
        </label>
        <button className="btn" disabled={busy}>Create draft</button>
      </form>
    </>
  );
}
