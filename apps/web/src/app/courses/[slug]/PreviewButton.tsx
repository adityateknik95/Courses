'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { LessonContent, Playback } from '@/components/LessonContent';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type State = 'loading' | 'ready' | 'signin' | 'error';

/**
 * Plays a preview lesson in a modal dialog without enrolling. Progress is not tracked.
 * Guests currently get a sign in prompt because GET /lessons/:id/playback requires a login.
 */
export function PreviewButton({ lessonId, slug }: { lessonId: string; slug: string }) {
  const { api } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>('loading');
  const [lesson, setLesson] = useState<Playback | null>(null);
  const [error, setError] = useState<string | null>(null);

  const show = async () => {
    dialogRef.current?.showModal();
    setOpen(true);
    if (lesson) return;
    setState('loading');
    try {
      setLesson(await api<Playback>(`/lessons/${lessonId}/playback`));
      setState('ready');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setState('signin');
      } else {
        setError((e as Error).message);
        setState('error');
      }
    }
  };

  return (
    <>
      <button type="button" className="btn secondary" onClick={show}>
        Watch free preview
      </button>
      <dialog
        ref={dialogRef}
        className="dialog"
        aria-labelledby="preview-title"
        onClose={() => setOpen(false)}
      >
        <div className="dialog-header">
          <h2 id="preview-title">{lesson ? `Free preview: ${lesson.title}` : 'Free preview'}</h2>
          <button type="button" className="btn secondary" onClick={() => dialogRef.current?.close()}>
            Close
          </button>
        </div>
        {/* Content only mounts while open, so a video stops when the dialog closes. */}
        {open && state === 'loading' && <p role="status" className="muted">Loading preview</p>}
        {open && state === 'ready' && lesson && <LessonContent lesson={lesson} completed={false} track={false} />}
        {open && state === 'signin' && (
          <div role="status" className="stack">
            <p>Sign in to watch this preview.</p>
            <Link className="btn" href={`/login?next=/courses/${slug}`}>Sign in</Link>
          </div>
        )}
        {open && state === 'error' && <p role="alert" className="error">{error}</p>}
      </dialog>
    </>
  );
}
