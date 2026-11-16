'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { safeNext, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const rawNext = useSearchParams().get('next');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const asInstructor = f.get('asInstructor') === 'on';
      await register({
        name: String(f.get('name')),
        email: String(f.get('email')),
        password: String(f.get('password')),
        asInstructor,
      });
      // Same rule as sign in: go back where the learner came from, if that is a safe path.
      router.push(safeNext(rawNext, asInstructor ? '/instructor' : '/courses'));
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
          <h1 className="h2">Create your account</h1>
          <p className="muted">Join for free and start learning today.</p>
        </div>
        <form className="stack" onSubmit={submit}>
          <label className="field">
            Full name
            <input name="name" required autoComplete="name" />
          </label>
          <label className="field">
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          {/* Hint sits outside the label so it describes the field instead of becoming its name. */}
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              aria-describedby="password-hint"
            />
            <span id="password-hint" className="hint">At least 8 characters</span>
          </div>
          <label className="check">
            <input name="asInstructor" type="checkbox" /> I want to teach
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="btn btn-lg btn-block" disabled={busy}>Create account</button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link href={withNext('/login', rawNext)}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
