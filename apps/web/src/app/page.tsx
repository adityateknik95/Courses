import Link from 'next/link';
import { CourseGrid } from '@/components/CourseGrid';
import { CourseCard, Paged, serverGet } from '@/lib/api';

export default async function Home() {
  const data = await serverGet<Paged<CourseCard>>('/courses?pageSize=8').catch(() => null);
  return (
    <>
      <section style={{ padding: '32px 0' }}>
        <h1 style={{ fontSize: '2.2rem', margin: 0 }}>Learn skills that matter</h1>
        <p className="muted">Video courses, quizzes and certificates from working practitioners.</p>
        <Link className="btn" href="/courses">Browse courses</Link>
      </section>
      <h2>Popular courses</h2>
      {data ? <CourseGrid courses={data.items} /> : <p className="error">Could not reach the API. Is it running on port 4000?</p>}
    </>
  );
}
