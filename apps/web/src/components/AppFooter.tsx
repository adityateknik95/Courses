'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AppFooter() {
  // The lesson player is a focused, full height layout.
  if (usePathname().startsWith('/learn/')) return null;
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Link href="/" className="brand">Courses</Link>
          <p className="small muted">Learn from expert instructors.</p>
        </div>
        <nav aria-label="Footer" className="footer-links">
          <ul>
            <li><Link href="/courses">Explore courses</Link></li>
            <li><Link href="/my-courses">My learning</Link></li>
            <li><Link href="/instructor">Teach on Courses</Link></li>
          </ul>
        </nav>
        <p className="small muted">© {new Date().getFullYear()} Courses</p>
      </div>
    </footer>
  );
}
