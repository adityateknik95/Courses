'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface MyCourse {
  id: string;
  slug: string;
  title: string;
  status: string;
  pricePaise: number;
  currency: string;
}

/**
 * Minimal instructor dashboard: list and create courses, submit for review.
 * Section / lesson editing and video upload (POST /uploads/presign -> PUT to S3 ->
 * POST /uploads/complete) are the next screens to build.
 */
export default function InstructorPage() {
  const { user, ready, api } = useAuth();
  const [courses, setCourses] = useState<MyCourse[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<MyCourse[]>('/instructor/courses').then(setCourses), [api]);

  useEffect(() => {
    if (user && user.role !== 'LEARNER') load().catch((e) => setError(e.message));
  }, [user, load]);

  if (!ready) return null;
  if (!user || user.role === 'LEARNER') return <p>Instructor accounts only.</p>;

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await api('/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: String(f.get('title')),
          description: String(f.get('description') ?? ''),
          pricePaise: Math.round(Number(f.get('price') || 0) * 100),
        }),
      });
      form.reset();
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submit = async (id: string) => {
    await api(`/courses/${id}/submit`, { method: 'POST' });
    await load();
  };

  return (
    <>
      <h1>Your courses</h1>
      {error && <p className="error">{error}</p>}
      <div className="grid" style={{ marginBottom: 32 }}>
        {courses.map((c) => (
          <div key={c.id} className="card">
            <h3><Link href={`/courses/${c.slug}`}>{c.title}</Link></h3>
            <span className="muted">{c.status.replace('_', ' ').toLowerCase()} · {formatPrice(c.pricePaise, c.currency)}</span>
            {c.status === 'DRAFT' && (
              <button className="btn secondary" onClick={() => submit(c.id)}>Submit for review</button>
            )}
          </div>
        ))}
      </div>
      <form className="stack" onSubmit={create}>
        <h2>New course</h2>
        <input name="title" placeholder="Title" minLength={3} required />
        <textarea name="description" placeholder="Description" rows={4} />
        <input name="price" type="number" min={0} step="1" placeholder="Price in ₹ (0 for free)" />
        <button className="btn">Create draft</button>
      </form>
    </>
  );
}
