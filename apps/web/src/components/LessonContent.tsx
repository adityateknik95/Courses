'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';

export interface Playback {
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

interface LessonProps {
  lesson: Playback;
  completed: boolean;
  onComplete?: () => void;
  /** false for previews: no progress is saved and nothing can be marked complete. */
  track?: boolean;
}

const HEARTBEAT_MS = 20_000;

export function LessonContent(props: LessonProps) {
  switch (props.lesson.type) {
    case 'VIDEO':
      return <VideoLesson {...props} />;
    case 'ARTICLE':
      return <ArticleLesson {...props} />;
    case 'QUIZ':
      return <QuizLesson {...props} />;
  }
}

function VideoLesson({ lesson, onComplete, track = true }: LessonProps) {
  const { api } = useAuth();
  const ref = useRef<HTMLVideoElement>(null);
  const ready = lesson.videoStatus === 'READY' && !!lesson.url;
  // Kept in a ref so a new callback from the parent doesn't reload the video.
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const video = ref.current;
    if (!video || !ready) return;
    let destroy: (() => void) | undefined;
    if (lesson.hls && !video.canPlayType('application/vnd.apple.mpegurl')) {
      import('hls.js').then(({ default: Hls }) => {
        const hls = new Hls();
        hls.loadSource(lesson.url!);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      });
    } else {
      video.src = lesson.url!;
    }
    video.currentTime = lesson.lastPositionSec;
    if (!track) return () => destroy?.();

    const send = (completed = false) =>
      api(`/lessons/${lesson.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ positionSec: Math.floor(video.currentTime), completed }),
      });
    const timer = setInterval(() => !video.paused && send().catch(() => {}), HEARTBEAT_MS);
    const onEnded = () => send(true).then(() => onCompleteRef.current?.()).catch(() => {});
    video.addEventListener('ended', onEnded);
    return () => {
      clearInterval(timer);
      video.removeEventListener('ended', onEnded);
      send().catch(() => {});
      destroy?.();
    };
  }, [lesson, api, ready, track]);

  if (!ready) {
    return (
      <p role="status" className="muted">
        This video is still processing. Please check back soon.
      </p>
    );
  }
  return <video ref={ref} controls playsInline aria-label={lesson.title} />;
}

function ArticleLesson({ lesson, completed, onComplete, track = true }: LessonProps) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const complete = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/lessons/${lesson.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ positionSec: 0, completed: true }),
      });
      onComplete?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="article">{lesson.body}</div>
      {track && !completed && (
        <p>
          <button className="btn" disabled={busy} onClick={complete}>Mark as complete</button>
        </p>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
}

function QuizLesson({ lesson, onComplete, track = true }: LessonProps) {
  const { api } = useAuth();
  const questions = lesson.quiz?.questions ?? [];
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const r = await api<{ score: number; passed: boolean }>(`/quizzes/${lesson.quiz!.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setResult(r);
      if (r.passed) onComplete?.();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!questions.length) return <p className="muted">This quiz has no questions yet.</p>;

  return (
    <form className="stack quiz" onSubmit={submit}>
      {questions.map((q, qi) => (
        <fieldset key={q.id} className="card">
          <legend>{q.prompt}</legend>
          {q.options.map((opt, oi) => (
            <label key={oi} className="check">
              <input
                type="radio"
                name={q.id}
                checked={answers[qi] === oi}
                onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
              />
              {opt}
            </label>
          ))}
        </fieldset>
      ))}
      {track && <button className="btn" disabled={answers.includes(-1)}>Submit answers</button>}
      <p role="status" className={result && !result.passed ? 'error' : ''}>
        {result && `You scored ${result.score} percent. ${result.passed ? 'You passed.' : 'Not quite, try again.'}`}
      </p>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
