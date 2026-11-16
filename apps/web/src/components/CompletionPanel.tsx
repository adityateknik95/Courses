'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';

interface Certificate {
  courseId: string;
  verifyCode: string;
}

const POLL_MS = 1500;
const MAX_TRIES = 10;

/**
 * Shown when every lesson is complete. The certificate is issued by a background worker,
 * so poll briefly until it exists.
 */
export function CompletionPanel({ courseId, autoFocus }: { courseId: string; autoFocus: boolean }) {
  const { api } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (autoFocus) headingRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let i = 0; i < MAX_TRIES && !cancelled; i++) {
        const certs = await api<Certificate[]>('/me/certificates').catch(() => []);
        const mine = certs.find((c) => c.courseId === courseId);
        if (mine) return !cancelled && setCode(mine.verifyCode);
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
      if (!cancelled) setGaveUp(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [api, courseId]);

  return (
    <section className="card completion" aria-labelledby="completion-title">
      <h2 id="completion-title" ref={headingRef} tabIndex={-1}>
        You finished the course
      </h2>
      <p>Great work. Every lesson is complete.</p>
      <p role="status" className="muted">
        {code ? 'Your certificate is ready.' : gaveUp ? 'Your certificate will appear in My learning shortly.' : 'Preparing your certificate'}
      </p>
      <div className="actions">
        {code && (
          <Link className="btn" href={`/verify/${code}`}>View certificate</Link>
        )}
        <Link className={code ? 'btn btn-secondary' : 'btn'} href="/my-courses#certificates">My learning</Link>
      </div>
    </section>
  );
}
