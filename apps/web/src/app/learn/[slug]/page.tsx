'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CompletionPanel } from '@/components/CompletionPanel';
import { GateCard } from '@/components/GateCard';
import { Icon, IconName } from '@/components/Icon';
import { LessonContent, Playback } from '@/components/LessonContent';
import { Skeleton } from '@/components/Skeleton';
import { ApiError, CourseDetail, CourseProgress, LessonSummary, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type PageState = 'loading' | 'ready' | 'not-found' | 'no-access' | 'error';

const TYPE: Record<LessonSummary['type'], { icon: IconName; label: string }> = {
  VIDEO: { icon: 'video', label: 'Video' },
  ARTICLE: { icon: 'article', label: 'Reading' },
  QUIZ: { icon: 'quiz', label: 'Quiz' },
};
const fmtMinutes = (s: number) => (s ? `${Math.max(1, Math.round(s / 60))} min` : '');

/** Slim header for the focused player: logo, back link, course title and overall progress. */
function LearnBar({ title, progress }: { title?: string; progress?: ReactNode }) {
  return (
    <header className="learn-bar">
      <div className="learn-bar-inner">
        <Link href="/" className="brand">Courses</Link>
        <span className="learn-bar-divider" aria-hidden="true" />
        <Link href="/my-courses" className="back-link">
          <Icon name="chevronLeft" className="icon-sm" />
          My learning
        </Link>
        {title ? <h1 className="learn-title">{title}</h1> : <span className="learn-title" />}
        {progress}
      </div>
    </header>
  );
}

export default function LearnPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, ready, api } = useAuth();
  const [pageState, setPageState] = useState<PageState>('loading');
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [completed, setCompleted] = useState<Set<string>>(() => new Set());
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [lesson, setLesson] = useState<Playback | null>(null);
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lessonsOpen, setLessonsOpen] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeadingOnLoad = useRef(false);
  const latestRequest = useRef<string | null>(null);

  const lessons = useMemo(() => course?.sections.flatMap((s) => s.lessons) ?? [], [course]);

  const open = useCallback(
    (id: string, moveFocus = false) => {
      latestRequest.current = id;
      focusHeadingOnLoad.current = moveFocus;
      setCurrentId(id);
      setLesson(null);
      setError(null);
      setJustCompleted(null);
      setLessonsOpen(false);
      api<Playback>(`/lessons/${id}/playback`)
        .then((p) => latestRequest.current === id && setLesson(p))
        .catch((e) => latestRequest.current === id && setError(e.message));
    },
    [api],
  );

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setPageState('loading');
    (async () => {
      // The course itself is public, so guests still see which course they are being asked to join.
      let c: CourseDetail;
      try {
        c = await api<CourseDetail>(`/courses/${slug}`);
      } catch (e) {
        if (cancelled) return;
        setPageState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error');
        setError((e as Error).message);
        return;
      }
      if (cancelled) return;
      setCourse(c);
      if (!user) return setPageState('ready'); // rendered as the sign in gate below

      let progress: CourseProgress | null = null;
      try {
        progress = await api<CourseProgress>(`/courses/${c.id}/progress`);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 403) return setPageState('no-access');
        // Anything else: still let them learn, just without resume and ticks.
      }
      if (cancelled) return;
      // Resume at the first lesson that isn't completed yet.
      const done = new Set(progress?.lessons.filter((l) => l.completed).map((l) => l.lessonId));
      setCompleted(done);
      setPageState('ready');
      const all = c.sections.flatMap((s) => s.lessons);
      const target = all.find((l) => !done.has(l.id)) ?? all[0];
      if (target) open(target.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, user, slug, api, open]);

  // Move focus to the lesson title when the learner picks a lesson, so screen readers follow.
  useEffect(() => {
    if (lesson && focusHeadingOnLoad.current) {
      headingRef.current?.focus();
      focusHeadingOnLoad.current = false;
    }
  }, [lesson]);

  const markComplete = useCallback((id: string) => {
    setCompleted((prev) => new Set(prev).add(id));
    setJustCompleted(id);
  }, []);

  const here = `/learn/${slug}`;

  if (!ready || pageState === 'loading') {
    return (
      <>
        <LearnBar />
        <div className="container page">
          <Skeleton label="Loading course" lines={4} />
        </div>
      </>
    );
  }
  if (pageState === 'not-found') {
    return (
      <>
        <LearnBar />
        <GateCard title="Course not found" actions={<Link className="btn" href="/courses">Explore courses</Link>}>
          <p>This course does not exist or is no longer available.</p>
        </GateCard>
      </>
    );
  }
  if (pageState === 'error' || !course) {
    return (
      <>
        <LearnBar />
        <GateCard
          alert
          title="Something went wrong"
          actions={<button className="btn" onClick={() => window.location.reload()}>Try again</button>}
        >
          <p>We could not load this course. {error}</p>
        </GateCard>
      </>
    );
  }
  if (!user) {
    return (
      <>
        <LearnBar />
        <GateCard
          eyebrow="You are about to start"
          title={course.title}
          actions={
            <>
              <Link className="btn" href={withNext('/login', here)}>Sign in to continue</Link>
              <Link className="btn btn-secondary" href={withNext('/register', here)}>Create account</Link>
            </>
          }
        >
          <p>Sign in to track your progress and earn a certificate.</p>
        </GateCard>
      </>
    );
  }
  if (pageState === 'no-access') {
    return (
      <>
        <LearnBar />
        <GateCard title={course.title} actions={<Link className="btn" href={`/courses/${course.slug}`}>View course</Link>}>
          <p>Enroll in this course to start learning.</p>
        </GateCard>
      </>
    );
  }

  const doneCount = lessons.filter((l) => completed.has(l.id)).length;
  const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0;
  const index = lessons.findIndex((l) => l.id === currentId);
  const isDone = !!currentId && completed.has(currentId);
  const next = index >= 0 ? lessons[index + 1] : undefined;
  const firstUnfinished = lessons.find((l) => !completed.has(l.id));
  const nextTarget = next ?? firstUnfinished;
  const allDone = lessons.length > 0 && doneCount === lessons.length;

  return (
    <>
      <LearnBar
        title={course.title}
        progress={
          <div className="learn-progress">
            <progress
              className="course-progress"
              max={100}
              value={percent}
              aria-label={`Course progress, ${percent} percent`}
            />
            <span className="small muted">
              {doneCount} of {lessons.length} done
            </span>
          </div>
        }
      />

      <div className="learn-layout">
        <nav aria-label="Lessons" className="outline">
          <div className="outline-header">
            <h2>Course outline</h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary lessons-toggle"
            aria-expanded={lessonsOpen}
            aria-controls="lesson-list"
            onClick={() => setLessonsOpen((o) => !o)}
          >
            Lessons
            <span className="small muted">
              {doneCount} of {lessons.length} complete
            </span>
          </button>
          <div id="lesson-list" className={`lesson-list${lessonsOpen ? ' open' : ''}`}>
            {course.sections.map((s) => (
              <div key={s.id}>
                <h3 className="section-title">{s.title}</h3>
                <ol>
                  {s.lessons.map((l) => {
                    const done = completed.has(l.id);
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          aria-current={l.id === currentId ? 'step' : undefined}
                          onClick={() => open(l.id, true)}
                        >
                          <span className={`tick${done ? ' is-done' : ''}`} aria-hidden="true">
                            {done && <Icon name="check" />}
                          </span>
                          <span className="lesson-row-text">
                            <span>
                              {l.title}
                              {done && <span className="sr-only">, completed</span>}
                            </span>
                            <span className="lesson-row-meta">
                              <Icon name={TYPE[l.type].icon} />
                              {TYPE[l.type].label}
                              {l.durationSec > 0 && ` · ${fmtMinutes(l.durationSec)}`}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </nav>

        <section className="learn-content" aria-label="Lesson">
          <p role="status" className="sr-only">
            {justCompleted ? 'Lesson complete' : ''}
          </p>
          {error && <p role="alert" className="error">{error}</p>}
          {!lesson && !error && currentId && <Skeleton label="Loading lesson" />}
          {lesson && (
            <>
              <h2 ref={headingRef} tabIndex={-1} className="lesson-title">
                {lesson.title}
              </h2>
              <div className="lesson-body">
                <LessonContent
                  key={lesson.id}
                  lesson={lesson}
                  completed={isDone}
                  onComplete={() => markComplete(lesson.id)}
                />
              </div>
              {isDone && allDone && (
                <CompletionPanel courseId={course.id} autoFocus={justCompleted === lesson.id} />
              )}
              {isDone && (
                <div className="lesson-footer">
                  <p className="done">
                    <Icon name="check" className="icon-sm" /> Completed
                  </p>
                  {!allDone && nextTarget && (
                    <NextLesson
                      label={next ? 'Next lesson' : 'Next unfinished lesson'}
                      title={nextTarget.title}
                      autoFocus={justCompleted === lesson.id}
                      onClick={() => open(nextTarget.id, true)}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function NextLesson(props: { label: string; title: string; autoFocus: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (props.autoFocus) ref.current?.focus();
  }, [props.autoFocus]);
  return (
    <div className="next-step">
      <span id="next-title" className="small muted">{props.title}</span>
      <button ref={ref} type="button" className="btn" onClick={props.onClick} aria-describedby="next-title">
        {props.label}
      </button>
    </div>
  );
}
