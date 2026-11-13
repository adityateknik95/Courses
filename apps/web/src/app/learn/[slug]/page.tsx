'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompletionPanel } from '@/components/CompletionPanel';
import { LessonContent, Playback } from '@/components/LessonContent';
import { Skeleton } from '@/components/Skeleton';
import { ApiError, CourseDetail, CourseProgress, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type PageState = 'loading' | 'ready' | 'not-found' | 'no-access' | 'error';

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

  if (!ready || pageState === 'loading') return <Skeleton label="Loading course" lines={4} />;
  if (pageState === 'not-found') {
    return (
      <div className="card gate">
        <h1>Course not found</h1>
        <p>This course does not exist or is no longer available.</p>
        <div className="actions">
          <Link className="btn" href="/courses">Browse courses</Link>
        </div>
      </div>
    );
  }
  if (pageState === 'error' || !course) {
    return (
      <div className="card gate" role="alert">
        <h1>Something went wrong</h1>
        <p>We could not load this course. {error}</p>
        <div className="actions">
          <button className="btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="card gate">
        <p className="muted">You are about to start</p>
        <h1>{course.title}</h1>
        <p>Sign in to track your progress and earn a certificate.</p>
        <div className="actions">
          <Link className="btn" href={withNext('/login', here)}>Sign in to continue</Link>
          <Link className="btn secondary" href={withNext('/register', here)}>Create account</Link>
        </div>
      </div>
    );
  }
  if (pageState === 'no-access') {
    return (
      <div className="card gate">
        <h1>{course.title}</h1>
        <p>Enroll in this course to start learning.</p>
        <div className="actions">
          <Link className="btn" href={`/courses/${course.slug}`}>View course</Link>
        </div>
      </div>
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
    <div className="learn">
      <header className="learn-header">
        <h1 className="learn-title">{course.title}</h1>
        <progress
          className="course-progress"
          max={100}
          value={percent}
          aria-label={`Course progress, ${percent} percent`}
        />
        <span className="muted">
          {doneCount} of {lessons.length} lessons complete
        </span>
      </header>

      <div className="player">
        <nav aria-label="Lessons" className="lesson-nav">
          <button
            type="button"
            className="btn secondary lessons-toggle"
            aria-expanded={lessonsOpen}
            aria-controls="lesson-list"
            onClick={() => setLessonsOpen((o) => !o)}
          >
            Lessons
            <span aria-hidden="true">{lessonsOpen ? '▴' : '▾'}</span>
          </button>
          <div id="lesson-list" className={`lesson-list${lessonsOpen ? ' open' : ''}`}>
            {course.sections.map((s) => (
              <div key={s.id}>
                <h2 className="section-title">{s.title}</h2>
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
                          <span className="tick" aria-hidden="true">{done ? '✓' : ''}</span>
                          <span>
                            {l.title}
                            {done && <span className="sr-only">, completed</span>}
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

        <section className="lesson-main" aria-label="Lesson">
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
              <LessonContent
                key={lesson.id}
                lesson={lesson}
                completed={isDone}
                onComplete={() => markComplete(lesson.id)}
              />
              {isDone && <p className="done">✓ Completed</p>}
              {isDone && allDone && (
                <CompletionPanel courseId={course.id} autoFocus={justCompleted === lesson.id} />
              )}
              {isDone && !allDone && nextTarget && (
                <NextLesson
                  label={next ? 'Next lesson' : 'Next unfinished lesson'}
                  title={nextTarget.title}
                  autoFocus={justCompleted === lesson.id}
                  onClick={() => open(nextTarget.id, true)}
                />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function NextLesson(props: { label: string; title: string; autoFocus: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (props.autoFocus) ref.current?.focus();
  }, [props.autoFocus]);
  return (
    <div className="next-step">
      <button ref={ref} type="button" className="btn" onClick={props.onClick} aria-describedby="next-title">
        {props.label}
      </button>
      <span id="next-title" className="muted">{props.title}</span>
    </div>
  );
}
