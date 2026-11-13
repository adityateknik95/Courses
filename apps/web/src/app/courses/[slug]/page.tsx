import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CourseDetail, formatPrice, levelLabel, serverGet } from '@/lib/api';
import { CourseCover } from '@/components/CourseCover';
import { EnrollButton } from './EnrollButton';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await serverGet<CourseDetail>(`/courses/${(await params).slug}`);
  return { title: course?.title ?? 'Course', description: course?.description.slice(0, 160) };
}

const fmtDuration = (s: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

export default async function CoursePage({ params }: Props) {
  const course = await serverGet<CourseDetail>(`/courses/${(await params).slug}`);
  if (!course) notFound();
  const lessonCount = course.sections.reduce((n, s) => n + s.lessons.length, 0);
  const previewLesson = course.sections.flatMap((s) => s.lessons).find((l) => l.isPreview);

  return (
    <article>
      <div className="cover-hero">
        <CourseCover title={course.title} thumbnailUrl={course.thumbnailUrl} />
      </div>
      <p className="muted">{course.category?.name}</p>
      <h1 style={{ marginTop: 0 }}>{course.title}</h1>
      <p className="muted">
        By {course.instructor.name} · {lessonCount} lessons
        {course.ratingCount > 0 && ` · ★ ${course.ratingAvg.toFixed(1)} (${course.ratingCount})`}
      </p>
      <div className="tags">
        <span className="pill">{levelLabel(course.level)}</span>
        <p className="price" style={{ fontSize: '1.4rem' }}>{formatPrice(course.pricePaise, course.currency)}</p>
      </div>
      <EnrollButton
        courseId={course.id}
        slug={course.slug}
        pricePaise={course.pricePaise}
        title={course.title}
        previewLessonId={previewLesson?.id}
      />

      <h2>About this course</h2>
      <p style={{ whiteSpace: 'pre-wrap' }}>{course.description}</p>

      <h2>Curriculum</h2>
      {course.sections.map((s) => (
        <section key={s.id} className="card" style={{ marginBottom: 12 }}>
          <h3>{s.title}</h3>
          {s.lessons.map((l) => (
            <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>
                {l.title} <span className="muted">({l.type.toLowerCase()})</span>
                {l.isPreview && <span className="muted"> · preview</span>}
              </span>
              <span className="muted">{fmtDuration(l.durationSec)}</span>
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}
