'use client';

import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LessonContent, Playback } from '@/components/LessonContent';
import type { CourseDetail, CourseProgress } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function LearnPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, ready, api } = useAuth();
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
    if (!ready || !user) return;
    api<CourseDetail>(`/courses/${slug}`)
      .then(async (c) => {
        setCourse(c);
        // Resume at the first lesson that isn't completed yet.
        const progress = await api<CourseProgress>(`/courses/${c.id}/progress`).catch(() => null);
        const done = new Set(progress?.lessons.filter((l) => l.completed).map((l) => l.lessonId));
        setCompleted(done);
        const all = c.sections.flatMap((s) => s.lessons);
        const target = all.find((l) => !done.has(l.id)) ?? all[0];
        if (target) open(target.id);
      })
      .catch((e) => setError(e.message));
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

  if (!ready) return null;
  if (!user) return <p>Please <a href={`/login?next=/learn/${slug}`}>log in</a> to continue.</p>;
  if (!course) return <p className={error ? 'error' : 'muted'}>{error ?? 'Loading…'}</p>;

  const doneCount = lessons.filter((l) => completed.has(l.id)).length;
  const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0;
  const index = lessons.findIndex((l) => l.id === currentId);
  const isDone = !!currentId && completed.has(currentId);
  const next = index >= 0 ? lessons[index + 1] : undefined;
  const firstUnfinished = lessons.find((l) => !completed.has(l.id));
  const nextTarget = next ?? firstUnfinished;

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
              {isDone && nextTarget && (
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
