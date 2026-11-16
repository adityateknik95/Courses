'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { safeNext, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const rawNext = useSearchParams().get('next');
  const next = safeNext(rawNext, '/my-courses');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(String(f.get('email')), String(f.get('password')));
      router.push(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="container auth-shell">
      <div className="card auth-card">
        <Link href="/" className="brand">Courses</Link>
        <div className="auth-head">
          <h1 className="h2">Welcome back</h1>
          <p className="muted">Sign in to continue learning.</p>
        </div>
        <form className="stack" onSubmit={submit}>
          <label className="field">
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label className="field">
            Password
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="btn btn-lg btn-block" disabled={busy}>Sign in</button>
        </form>
        <p className="auth-switch">
          New here? <Link href={withNext('/register', rawNext)}>Create account</Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
