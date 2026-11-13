'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth, User } from '@/lib/auth';

/* ---------- icons (decorative; every link also has visible text) ---------- */

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  browse: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z',
  learning: 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 5v15a2 2 0 002 2h13',
  certificate: 'M12 3a6 6 0 100 12 6 6 0 000-12zM8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7',
  teach: 'M3 4h18v12H3zM8 21l4-5 4 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  signout: 'M15 12H4M8 8l-4 4 4 4M14 4h5v16h-5',
} as const;

function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}

/* ---------- navigation model ---------- */

interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof PATHS;
  /** Which paths count as "you are here" for this item. */
  match: (path: string) => boolean;
  show: (user: User | null) => boolean;
}

const NAV: NavItem[] = [
  { href: '/', label: 'Home', icon: 'home', match: (p) => p === '/', show: () => true },
  {
    href: '/courses',
    label: 'Browse courses',
    icon: 'browse',
    match: (p) => p.startsWith('/courses'),
    show: () => true,
  },
  {
    href: '/my-courses',
    label: 'My learning',
    icon: 'learning',
    match: (p) => p.startsWith('/my-courses') || p.startsWith('/learn'),
    show: (u) => !!u,
  },
  {
    href: '/my-courses#certificates',
    label: 'Certificates',
    icon: 'certificate',
    match: (p) => p.startsWith('/verify'),
    show: (u) => !!u,
  },
  {
    href: '/instructor',
    label: 'Teach',
    icon: 'teach',
    match: (p) => p.startsWith('/instructor'),
    show: (u) => !!u && u.role !== 'LEARNER',
  },
];

const ROLE_LABEL: Record<User['role'], string> = {
  LEARNER: 'Learner',
  INSTRUCTOR: 'Instructor',
  ADMIN: 'Admin',
};

interface Enrollment {
  courseId: string;
  progressPercent: number;
  course: { slug: string; title: string };
}

/* ---------- shared content for the desktop sidebar and the mobile drawer ---------- */

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, ready, logout, api } = useAuth();
  const pathname = usePathname();
  const [inProgress, setInProgress] = useState<Enrollment[]>([]);

  // Shortcut back into unfinished courses. Refreshed on navigation so progress stays current.
  useEffect(() => {
    if (!user) return setInProgress([]);
    api<Enrollment[]>('/me/enrollments')
      .then((list) => setInProgress(list.filter((e) => e.progressPercent < 100).slice(0, 3)))
      .catch(() => setInProgress([]));
  }, [user, api, pathname]);

  return (
    <div className="sidebar-inner">
      <Link href="/" className="brand" onClick={onNavigate}>
        Courses
      </Link>

      <nav aria-label="Main">
        <ul className="side-nav">
          {NAV.filter((item) => item.show(ready ? user : null)).map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="side-link"
                  aria-current={active ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {inProgress.length > 0 && (
        <section className="side-section" aria-labelledby="continue-title">
          <h2 id="continue-title" className="side-heading">Continue learning</h2>
          <ul className="side-courses">
            {inProgress.map((e) => (
              <li key={e.courseId}>
                <Link
                  href={`/learn/${e.course.slug}`}
                  className="side-course"
                  aria-current={pathname === `/learn/${e.course.slug}` ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <span className="side-course-title">{e.course.title}</span>
                  <progress
                    className="course-progress"
                    max={100}
                    value={e.progressPercent}
                    aria-label={`${e.progressPercent} percent complete`}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="side-account">
        {ready && user && (
          <>
            <div className="side-user">
              <span className="avatar" aria-hidden="true">{user.name.trim()[0]?.toUpperCase() ?? '?'}</span>
              <span>
                <span className="side-user-name">{user.name}</span>
                <span className="muted">{ROLE_LABEL[user.role]}</span>
              </span>
            </div>
            <button
              type="button"
              className="btn secondary side-signout"
              onClick={() => {
                onNavigate?.();
                logout();
              }}
            >
              <Icon name="signout" />
              Sign out
            </button>
          </>
        )}
        {ready && !user && (
          <div className="stack">
            <Link className="btn" href="/login" onClick={onNavigate}>Sign in</Link>
            <Link className="btn secondary" href="/register" onClick={onNavigate}>Create account</Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- shell: persistent sidebar on desktop, top bar + drawer below 1024px ---------- */

export function Sidebar() {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const close = useCallback(() => drawerRef.current?.close(), []);

  // Close the drawer after navigating, and if the window grows to the desktop layout.
  useEffect(() => close(), [pathname, close]);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onChange = () => wide.matches && close();
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [close]);

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">Courses</Link>
        <button
          type="button"
          className="btn secondary"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="nav-drawer"
          onClick={() => {
            drawerRef.current?.showModal();
            setOpen(true);
          }}
        >
          <Icon name="menu" />
          Menu
        </button>
      </header>

      <aside className="sidebar">
        <SidebarContent />
      </aside>

      <dialog
        id="nav-drawer"
        ref={drawerRef}
        className="drawer"
        aria-label="Menu"
        onClose={() => setOpen(false)}
        // A click on the backdrop lands on the dialog element itself.
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {/* The dialog itself has no padding, so only real backdrop clicks hit it. */}
        {open && (
          <div className="drawer-body">
            {/* Content mounts after showModal(), so move focus in explicitly. */}
            <button type="button" className="btn secondary drawer-close" onClick={close} autoFocus>
              <Icon name="close" />
              Close
            </button>
            <SidebarContent onNavigate={close} />
          </div>
        )}
      </dialog>
    </>
  );
}
