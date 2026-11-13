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

interface QuizResult {
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  passScore: number;
  results: { questionId: string; correct: boolean }[];
}

function QuizLesson({ lesson, completed, onComplete, track = true }: LessonProps) {
  const { api } = useAuth();
  const questions = lesson.quiz?.questions ?? [];
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstOption = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<QuizResult>(`/quizzes/${lesson.quiz!.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setResult(r);
      if (r.passed) onComplete?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tryAgain = () => {
    setAnswers(questions.map(() => -1));
    setResult(null);
    // Wait for the re-render that re-enables the fieldsets before moving focus.
    setTimeout(() => firstOption.current?.focus(), 0);
  };

  if (!questions.length) return <p className="muted">This quiz has no questions yet.</p>;

  const outcome = (questionId: string) => result?.results.find((r) => r.questionId === questionId);
  const answered = !answers.includes(-1);

  return (
    <form className="stack quiz" onSubmit={submit}>
      {completed && !result && <p className="muted">You already passed this quiz. You can take it again for practice.</p>}
      {questions.map((q, qi) => {
        const o = outcome(q.id);
        return (
          <fieldset
            key={q.id}
            className={`card question${o ? (o.correct ? ' is-correct' : ' is-wrong') : ''}`}
            disabled={!!result || busy}
          >
            <legend>
              <span className="muted">Question {qi + 1} of {questions.length}</span>
              <br />
              {q.prompt}
            </legend>
            {q.options.map((opt, oi) => {
              // Disabled radios look the same checked or not, so mark the chosen one in text.
              const chosen = !!result && answers[qi] === oi;
              return (
                <label key={oi} className={`check${chosen ? ' chosen' : ''}`}>
                  <input
                    ref={qi === 0 && oi === 0 ? firstOption : undefined}
                    type="radio"
                    name={q.id}
                    checked={answers[qi] === oi}
                    onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                  />
                  {opt}
                  {chosen && <span className="your-answer">Your answer</span>}
                </label>
              );
            })}
            {o && (
              <p className={o.correct ? 'done' : 'error'}>
                <span aria-hidden="true">{o.correct ? '✓ ' : '✗ '}</span>
                {o.correct ? 'Correct' : 'Incorrect'}
              </p>
            )}
          </fieldset>
        );
      })}

      <p role="status" className={result && !result.passed ? 'error' : result ? 'done' : ''}>
        {result &&
          (result.passed
            ? `You passed with ${result.score} percent (${result.correct} of ${result.total} correct).`
            : `You scored ${result.score} percent (${result.correct} of ${result.total} correct). You need ${result.passScore} percent to pass.`)}
      </p>

      {track && !result && (
        <div className="actions">
          <button className="btn" disabled={!answered || busy}>Submit answers</button>
          {!answered && <span className="muted">Answer every question to submit.</span>}
        </div>
      )}
      {track && result && !result.passed && (
        <div className="actions">
          <button type="button" className="btn" onClick={tryAgain}>Try again</button>
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
