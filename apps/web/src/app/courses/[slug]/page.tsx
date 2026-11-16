import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/Badge';
import { CourseCover } from '@/components/CourseCover';
import { Rating } from '@/components/CourseGrid';
import { Icon, IconName } from '@/components/Icon';
import { Breadcrumb } from '@/components/PageHeader';
import { CourseDetail, LessonSummary, formatPrice, levelLabel, serverGet } from '@/lib/api';
import { EnrollButton } from './EnrollButton';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await serverGet<CourseDetail>(`/courses/${(await params).slug}`);
  return { title: course?.title ?? 'Course', description: course?.description.slice(0, 160) };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const fmtClock = (s: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');
function fmtTotal(s: number) {
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

const TYPE: Record<LessonSummary['type'], { icon: IconName; label: string }> = {
  VIDEO: { icon: 'video', label: 'Video' },
  ARTICLE: { icon: 'article', label: 'Article' },
  QUIZ: { icon: 'quiz', label: 'Quiz' },
};

/** First paragraph of the description, trimmed for the banner. */
function lead(text: string) {
  const first = text.split(/\n\s*\n/)[0].trim();
  return first.length > 220 ? `${first.slice(0, 217).trimEnd()}…` : first;
}

export default async function CoursePage({ params }: Props) {
  const course = await serverGet<CourseDetail>(`/courses/${(await params).slug}`);
  if (!course) notFound();
  const lessons = course.sections.flatMap((s) => s.lessons);
  const previewLesson = lessons.find((l) => l.isPreview);
  const videoSeconds = lessons.filter((l) => l.type === 'VIDEO').reduce((n, l) => n + l.durationSec, 0);
  const quizzes = lessons.filter((l) => l.type === 'QUIZ').length;
  const articles = lessons.filter((l) => l.type === 'ARTICLE').length;

  const includes: { icon: IconName; text: string }[] = [
    { icon: 'list', text: plural(lessons.length, 'lesson') },
    ...(videoSeconds ? [{ icon: 'video' as const, text: `${fmtTotal(videoSeconds)} of video` }] : []),
    ...(articles ? [{ icon: 'article' as const, text: plural(articles, 'reading') }] : []),
    ...(quizzes ? [{ icon: 'quiz' as const, text: `${quizzes} ${quizzes === 1 ? 'quiz' : 'quizzes'}` }] : []),
    { icon: 'certificate', text: 'Certificate of completion' },
  ];

  return (
    <>
      <div className="course-banner">
        <div className="container course-banner-inner">
          <Breadcrumb
            items={[
              { label: 'Explore', href: '/courses' },
              ...(course.category
                ? [{ label: course.category.name, href: `/courses?category=${encodeURIComponent(course.category.slug)}` }]
                : []),
            ]}
          />
          <h1>{course.title}</h1>
          {course.description && <p className="course-lead">{lead(course.description)}</p>}
          <div className="course-meta">
            <span>
              By <strong>{course.instructor.name}</strong>
            </span>
            <Rating avg={course.ratingAvg} count={course.ratingCount} />
            <span>{plural(lessons.length, 'lesson')}</span>
            <Badge>{levelLabel(course.level)}</Badge>
          </div>
        </div>
      </div>

      <div className="container page course-layout">
        <aside className="course-aside" aria-label="Enroll">
          <div className="card enroll-card">
            <div className="enroll-card-cover">
              <CourseCover title={course.title} thumbnailUrl={course.thumbnailUrl} />
            </div>
            <div className="enroll-card-body">
              <p className="enroll-price">{formatPrice(course.pricePaise, course.currency)}</p>
              <EnrollButton
                courseId={course.id}
                slug={course.slug}
                pricePaise={course.pricePaise}
                title={course.title}
                previewLessonId={previewLesson?.id}
              />
              <div className="includes">
                <h2 className="h3">This course includes</h2>
                <ul>
                  {includes.map((i) => (
                    <li key={i.text}>
                      <Icon name={i.icon} className="icon-sm" />
                      {i.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </aside>

        <div className="course-main">
          {course.sections.length > 0 && (
            <section className="section" aria-labelledby="cover-title">
              <div className="card outcomes-card">
                <h2 id="cover-title" className="h3">What you will cover</h2>
                <ul className="outcomes">
                  {course.sections.map((s) => (
                    <li key={s.id}>
                      <Icon name="check" className="icon-sm" />
                      {s.title}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <section className="section" aria-labelledby="about-title">
            <div className="section-header">
              <h2 id="about-title">About this course</h2>
            </div>
            <p className="prose">{course.description}</p>
          </section>

          <section className="section" aria-labelledby="curriculum-title">
            <div className="section-header">
              <h2 id="curriculum-title">Curriculum</h2>
              <span className="small muted">
                {plural(course.sections.length, 'section')} · {plural(lessons.length, 'lesson')}
              </span>
            </div>
            {course.sections.length === 0 ? (
              <p className="muted">The curriculum is being prepared.</p>
            ) : (
              <div className="curriculum">
                {course.sections.map((s, i) => {
                  const total = s.lessons.reduce((n, l) => n + l.durationSec, 0);
                  return (
                    <details key={s.id} className="curriculum-item" open={i === 0}>
                      <summary className="curriculum-summary">
                        <span className="curriculum-summary-title">{s.title}</span>
                        <span className="small muted">
                          {plural(s.lessons.length, 'lesson')}
                          {total > 0 && ` · ${fmtTotal(total)}`}
                        </span>
                        <Icon name="chevronDown" className="chevron" />
                      </summary>
                      <ul className="curriculum-lessons-list">
                        {s.lessons.map((l) => (
                          <li key={l.id} className="curriculum-lesson">
                            <Icon name={TYPE[l.type].icon} className="icon-sm" />
                            <span className="sr-only">{TYPE[l.type].label}:</span>
                            <span className="curriculum-lesson-title">{l.title}</span>
                            {l.isPreview && <Badge tone="brand">Preview</Badge>}
                            <span className="curriculum-lesson-time">{fmtClock(l.durationSec)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
