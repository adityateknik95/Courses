'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { GateCard } from '@/components/GateCard';
import { Icon } from '@/components/Icon';
import { PageHeader } from '@/components/PageHeader';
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(() => api<MyCourse[]>('/instructor/courses').then(setCourses), [api]);

  useEffect(() => {
    if (user && user.role !== 'LEARNER') load().catch((e) => setError(e.message));
  }, [user, load]);

  if (!ready) {
    return (
      <div className="container page">
        <Skeleton label="Loading your courses" />
      </div>
    );
  }
  if (!user) {
    return (
      <GateCard
        title="Teach on Courses"
        actions={<Link className="btn" href={withNext('/login', '/instructor')}>Sign in</Link>}
      >
        <p>Sign in with an instructor account to manage your courses.</p>
      </GateCard>
    );
  }
  if (user.role === 'LEARNER') {
    return (
      <GateCard title="Instructor accounts only">
        <p>This area is for instructors. Create an instructor account to publish courses.</p>
      </GateCard>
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

  const openDialog = () => {
    setError(null);
    dialogRef.current?.showModal();
    setDialogOpen(true);
  };

  const newCourseButton = (
    <button type="button" className="btn" aria-haspopup="dialog" onClick={openDialog}>
      <Icon name="plus" />
      New course
    </button>
  );

  return (
    <div className="container page">
      <PageHeader
        title="Your courses"
        description="Create drafts, build the curriculum and send courses for review."
        actions={newCourseButton}
      />

      {error && !dialogOpen && <p role="alert" className="error">{error}</p>}
      {courses === null ? (
        <Skeleton label="Loading your courses" />
      ) : courses.length === 0 ? (
        <EmptyState title="You have no courses yet">
          <p className="muted">Create your first draft to start building a course.</p>
          {newCourseButton}
        </EmptyState>
      ) : (
        <div className="card card-flush">
          <div className="table-scroll" role="region" aria-label="Your courses" tabIndex={0}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Status</th>
                  <th scope="col">Price</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td className="cell-title">
                      <Link className="cell-link" href={`/instructor/${c.id}`}>{c.title}</Link>
                    </td>
                    <td><StatusBadge status={c.status} /></td>
                    <td>{formatPrice(c.pricePaise, c.currency)}</td>
                    <td className="cell-actions">
                      <Link className="btn btn-secondary btn-sm" href={`/instructor/${c.id}`}>
                        Edit<span className="sr-only"> {c.title}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="dialog dialog-sm"
        aria-labelledby="new-course-title"
        onClose={() => setDialogOpen(false)}
      >
        <div className="dialog-header">
          <h2 id="new-course-title">New course</h2>
        </div>
        {dialogOpen && (
          <form className="stack" onSubmit={create}>
            <label className="field">
              Course title
              <input name="title" minLength={3} maxLength={150} required autoFocus />
            </label>
            <span className="hint">You can change the title, price and details in the next step.</span>
            {error && <p role="alert" className="error">{error}</p>}
            <div className="actions dialog-actions">
              <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.close()}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>Create draft</button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
