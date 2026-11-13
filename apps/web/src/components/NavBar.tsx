'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';

export function NavBar() {
  const { user, ready, logout } = useAuth();
  return (
    <nav className="nav">
      <Link href="/" className="brand">Courses</Link>
      <Link href="/courses">Browse</Link>
      {ready && user && <Link href="/my-courses">My learning</Link>}
      {ready && user && user.role !== 'LEARNER' && <Link href="/instructor">Teach</Link>}
      {ready && !user && <Link href="/login">Sign in</Link>}
      {ready && user && (
        <button className="btn secondary" onClick={() => logout()}>
          Sign out
        </button>
      )}
    </nav>
  );
}
