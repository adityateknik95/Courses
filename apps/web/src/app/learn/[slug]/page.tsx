'use client';

import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CourseDetail, CourseProgress, LessonSummary } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Playback {
  id: string;
  type: 'VIDEO' | 'ARTICLE' | 'QUIZ';
  title: string;
  lastPositionSec: number;
  completed: boolean;
  body?: string;
  url?: string | null;
  hls?: boolean;
  videoStatus?: string;
  quiz?: { id: string; questions: { id: string; prompt: string; options: string[] }[] } | null;
}

const HEARTBEAT_MS = 20_000;

export default function LearnPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, ready, api } = useAuth();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [lesson, setLesson] = useState<Playback | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || !user) return;
    api<CourseDetail>(`/courses/${slug}`)
      .then(async (c) => {
        setCourse(c);
        // Resume at the first lesson that isn't completed yet.
        const progress = await api<CourseProgress>(`/courses/${c.id}/progress`).catch(() => null);
        const done = new Set(progress?.lessons.filter((l) => l.completed).map((l) => l.lessonId));
        const all = c.sections.flatMap((s) => s.lessons);
        const target = all.find((l) => !done.has(l.id)) ?? all[0];
        if (target) open(target);
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, slug]);

  const open = useCallback(
    (l: LessonSummary) => {
      setError(null);
      api<Playback>(`/lessons/${l.id}/playback`).then(setLesson).catch((e) => setError(e.message));
    },
    [api],
  );

  if (!ready) return null;
  if (!user) return <p>Please <a href={`/login?next=/learn/${slug}`}>log in</a> to continue.</p>;
  if (!course) return <p className={error ? 'error' : 'muted'}>{error ?? 'Loading…'}</p>;

  return (
    <div className="player">
      <aside>
        <strong>{course.title}</strong>
        {course.sections.map((s) => (
          <div key={s.id}>
            <p className="muted" style={{ margin: '12px 8px 4px' }}>{s.title}</p>
            {s.lessons.map((l) => (
              <button key={l.id} className={lesson?.id === l.id ? 'active' : ''} onClick={() => open(l)}>
                {l.title}
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section>
        {error && <p className="error">{error}</p>}
        {lesson && <h2 style={{ marginTop: 0 }}>{lesson.title} {lesson.completed && '✓'}</h2>}
        {lesson?.type === 'VIDEO' && <VideoLesson key={lesson.id} lesson={lesson} />}
        {lesson?.type === 'ARTICLE' && <ArticleLesson key={lesson.id} lesson={lesson} />}
        {lesson?.type === 'QUIZ' && <QuizLesson key={lesson.id} lesson={lesson} />}
      </section>
    </div>
  );
}

function VideoLesson({ lesson }: { lesson: Playback }) {
  const { api } = useAuth();
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !lesson.url) return;
    let destroy: (() => void) | undefined;
    if (lesson.hls && !video.canPlayType('application/vnd.apple.mpegurl')) {
      import('hls.js').then(({ default: Hls }) => {
        const hls = new Hls();
        hls.loadSource(lesson.url!);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      });
    } else {
      video.src = lesson.url;
    }
    video.currentTime = lesson.lastPositionSec;

    const send = (completed = false) =>
      api(`/lessons/${lesson.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ positionSec: Math.floor(video.currentTime), completed }),
      }).catch(() => {});
    const timer = setInterval(() => !video.paused && send(), HEARTBEAT_MS);
    const onEnded = () => send(true);
    video.addEventListener('ended', onEnded);
    return () => {
      clearInterval(timer);
      video.removeEventListener('ended', onEnded);
      send();
      destroy?.();
    };
  }, [lesson, api]);

  if (lesson.videoStatus !== 'READY' || !lesson.url) {
    return <p className="muted">This video is still processing ({lesson.videoStatus?.toLowerCase()}).</p>;
  }
  return <video ref={ref} controls playsInline />;
}

function ArticleLesson({ lesson }: { lesson: Playback }) {
  const { api } = useAuth();
  const [done, setDone] = useState(lesson.completed);
  const complete = async () => {
    await api(`/lessons/${lesson.id}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ positionSec: 0, completed: true }),
    });
    setDone(true);
  };
  return (
    <>
      <div className="article">{lesson.body}</div>
      <p>
        <button className="btn" disabled={done} onClick={complete}>{done ? 'Completed' : 'Mark as complete'}</button>
      </p>
    </>
  );
}

function QuizLesson({ lesson }: { lesson: Playback }) {
  const { api } = useAuth();
  const questions = lesson.quiz?.questions ?? [];
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(
      await api(`/quizzes/${lesson.quiz!.id}/attempts`, { method: 'POST', body: JSON.stringify({ answers }) }),
    );
  };

  return (
    <form className="stack" onSubmit={submit} style={{ maxWidth: 640 }}>
      {questions.map((q, qi) => (
        <fieldset key={q.id} className="card">
          <legend>{q.prompt}</legend>
          {q.options.map((opt, oi) => (
            <label key={oi}>
              <input
                type="radio"
                name={q.id}
                checked={answers[qi] === oi}
                onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
              />{' '}
              {opt}
            </label>
          ))}
        </fieldset>
      ))}
      <button className="btn" disabled={answers.includes(-1)}>Submit</button>
      {result && (
        <p className={result.passed ? '' : 'error'}>
          Score {result.score}% · {result.passed ? 'Passed!' : 'Not quite, try again.'}
        </p>
      )}
    </form>
  );
}
