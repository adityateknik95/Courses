'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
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
      router.push(asInstructor ? '/instructor' : '/courses');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>Create account</h1>
      <input name="name" placeholder="Full name" required autoComplete="name" />
      <input name="email" type="email" placeholder="Email" required autoComplete="email" />
      <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required autoComplete="new-password" />
      <label>
        <input name="asInstructor" type="checkbox" /> I want to teach
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={busy}>Sign up</button>
    </form>
  );
}
