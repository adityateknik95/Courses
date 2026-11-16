import type { Metadata } from 'next';
import { CourseGrid } from '@/components/CourseGrid';
import { FilterPanel } from '@/components/FilterPanel';
import { Icon } from '@/components/Icon';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { CourseCard, Paged, serverGet } from '@/lib/api';

export const metadata: Metadata = { title: 'Explore courses' };

type Search = { query?: string; category?: string; level?: string; page?: string };

const LEVELS = [
  { value: '', label: 'Any level' },
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
];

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
  const total = data?.total ?? 0;
  const count = `${total} ${total === 1 ? 'result' : 'results'}${sp.query ? ` for "${sp.query}"` : ''}`;

  return (
    <div className="container page">
      <PageHeader title="Explore courses" description={count} />

      <div className="browse-layout">
        <FilterPanel>
          <form className="card" action="/courses" aria-label="Filters">
            {sp.query && <input type="hidden" name="query" value={sp.query} />}
            <fieldset className="filter-group">
              <legend>Category</legend>
              <label className="check">
                <input type="radio" name="category" value="" defaultChecked={!sp.category} />
                All categories
              </label>
              {categories?.map((c) => (
                <label key={c.id} className="check">
                  <input type="radio" name="category" value={c.slug} defaultChecked={sp.category === c.slug} />
                  {c.name}
                </label>
              ))}
            </fieldset>
            <fieldset className="filter-group">
              <legend>Level</legend>
              {LEVELS.map((l) => (
                <label key={l.value} className="check">
                  <input type="radio" name="level" value={l.value} defaultChecked={(sp.level ?? '') === l.value} />
                  {l.label}
                </label>
              ))}
            </fieldset>
            <button className="btn btn-block">Apply filters</button>
          </form>
        </FilterPanel>

        <div>
          <form className="results-search" action="/courses" role="search">
            <label htmlFor="results-query" className="sr-only">Search courses</label>
            <input id="results-query" name="query" type="search" placeholder="Search courses" defaultValue={sp.query} />
            {sp.category && <input type="hidden" name="category" value={sp.category} />}
            {sp.level && <input type="hidden" name="level" value={sp.level} />}
            <button className="btn">
              <Icon name="search" />
              Search
            </button>
          </form>
          <h2 className="sr-only">Results</h2>
          <CourseGrid courses={data?.items ?? []} />
          <Pagination page={page} pages={pages} href={pageHref} />
        </div>
      </div>
    </div>
  );
}
