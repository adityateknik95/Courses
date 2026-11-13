import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseGrid } from '@/components/CourseGrid';
import { CourseCard, Paged, serverGet } from '@/lib/api';

export const metadata: Metadata = { title: 'Browse courses' };

type Search = { query?: string; category?: string; level?: string; page?: string };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(
    Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== ''),
  );
  const [data, categories] = await Promise.all([
    serverGet<Paged<CourseCard>>(`/courses?${qs}`, 30),
    serverGet<{ id: string; name: string; slug: string }[]>('/categories', 300),
  ]);
  const page = data?.page ?? 1;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 1;
  const pageHref = (p: number) => `/courses?${new URLSearchParams({ ...Object.fromEntries(qs), page: String(p) })}`;

  return (
    <>
      <h1>Courses</h1>
      <form className="search" action="/courses">
        <input name="query" placeholder="Search courses" defaultValue={sp.query} />
        <select name="category" defaultValue={sp.category ?? ''}>
          <option value="">All categories</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select name="level" defaultValue={sp.level ?? ''}>
          <option value="">Any level</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </select>
        <button className="btn">Search</button>
      </form>
      <CourseGrid courses={data?.items ?? []} />
      {pages > 1 && (
        <p style={{ display: 'flex', gap: 12, marginTop: 20 }}>
          {page > 1 && <Link href={pageHref(page - 1)}>← Previous</Link>}
          <span className="muted">Page {page} of {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)}>Next →</Link>}
        </p>
      )}
    </>
  );
}
