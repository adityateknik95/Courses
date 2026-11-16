'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth, User } from '@/lib/auth';
import { ContinueLearning } from './ContinueLearning';
import { Icon, IconName } from './Icon';

/* ---------- navigation model ---------- */

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Which paths count as "you are here" for this item. */
  match: (path: string) => boolean;
  show: (user: User | null) => boolean;
}

const NAV: NavItem[] = [
  { href: '/courses', label: 'Explore', icon: 'explore', match: (p) => p.startsWith('/courses'), show: () => true },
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

const initialOf = (name: string) => name.trim()[0]?.toUpperCase() ?? '?';

/**
 * Same page hash links don't fire hashchange in the App Router, so tell an already open
 * My learning page which tab to show. A fresh page load reads the hash itself.
 */
const announceHash = (href: string) => {
  const hash = href.split('#')[1];
  if (hash) window.dispatchEvent(new CustomEvent('courses:hash', { detail: hash }));
};

/* ---------- account menu (desktop) ---------- */

function AccountMenu({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="account" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="account-button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden="true">{initialOf(user.name)}</span>
        <span className="sr-only">Account</span>
        <Icon name="chevronDown" className="icon-sm" />
      </button>
      <div id="account-menu" className="account-menu" hidden={!open}>
        <div className="account-identity">
          <span className="avatar" aria-hidden="true">{initialOf(user.name)}</span>
          <span>
            <span className="account-name">{user.name}</span>
            <span className="small muted">{ROLE_LABEL[user.role]}</span>
          </span>
        </div>
        <Link className="btn btn-secondary btn-block" href="/my-courses">My learning</Link>
        <button type="button" className="btn btn-ghost btn-block" onClick={onSignOut}>
          <Icon name="signout" />
          Sign out
        </button>
      </div>
    </div>
  );
}

/* ---------- header ---------- */

export function AppHeader() {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const closeDrawer = useCallback(() => drawerRef.current?.close(), []);

  // Close the drawer after navigating, and if the window grows to the desktop layout.
  useEffect(() => closeDrawer(), [pathname, closeDrawer]);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onChange = () => wide.matches && closeDrawer();
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [closeDrawer]);

  // The lesson player has its own focused header.
  if (pathname.startsWith('/learn/')) return null;

  const items = NAV.filter((item) => item.show(ready ? user : null));

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand">Courses</Link>

        <nav aria-label="Main" className="header-nav">
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="nav-link"
                  aria-current={item.match(pathname) ? 'page' : undefined}
                  onClick={() => announceHash(item.href)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <form className="header-search" action="/courses" role="search">
          <label htmlFor="header-query" className="sr-only">Search courses</label>
          <Icon name="search" />
          <input id="header-query" name="query" type="search" placeholder="What do you want to learn?" />
        </form>

        <div className="header-actions">
          {ready && user && <AccountMenu user={user} onSignOut={logout} />}
          {ready && !user && (
            <>
              <Link className="btn btn-ghost" href="/login">Sign in</Link>
              <Link className="btn" href="/register">Join for free</Link>
            </>
          )}
        </div>

        <div className="header-mobile">
          <Link className="btn btn-ghost icon-btn" href="/courses">
            <Icon name="search" />
            <span className="sr-only">Search courses</span>
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-controls="nav-drawer"
            onClick={() => {
              drawerRef.current?.showModal();
              setDrawerOpen(true);
            }}
          >
            <Icon name="menu" />
            Menu
          </button>
        </div>
      </div>

      <dialog
        id="nav-drawer"
        ref={drawerRef}
        className="drawer"
        aria-label="Menu"
        onClose={() => setDrawerOpen(false)}
        // A click on the backdrop lands on the dialog element itself.
        onClick={(e) => e.target === e.currentTarget && closeDrawer()}
      >
        {/* The dialog itself has no padding, so only real backdrop clicks hit it. */}
        {drawerOpen && (
          <div className="drawer-body">
            <div className="drawer-top">
              <Link href="/" className="brand" onClick={closeDrawer}>Courses</Link>
              {/* Content mounts after showModal(), so move focus in explicitly. */}
              <button type="button" className="btn btn-secondary" onClick={closeDrawer} autoFocus>
                <Icon name="close" />
                Close
              </button>
            </div>

            <form className="results-search" action="/courses" role="search">
              <label htmlFor="drawer-query" className="sr-only">Search courses</label>
              <input id="drawer-query" name="query" type="search" placeholder="What do you want to learn?" />
              <button className="btn btn-secondary icon-btn">
                <Icon name="search" />
                <span className="sr-only">Search</span>
              </button>
            </form>

            <nav aria-label="Main" className="drawer-nav">
              <ul>
                <li>
                  <Link href="/" className="drawer-link" aria-current={pathname === '/' ? 'page' : undefined} onClick={closeDrawer}>
                    <Icon name="home" />
                    Home
                  </Link>
                </li>
                {items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="drawer-link"
                      aria-current={item.match(pathname) ? 'page' : undefined}
                      onClick={() => {
                        closeDrawer();
                        announceHash(item.href);
                      }}
                    >
                      <Icon name={item.icon} />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <ContinueLearning variant="compact" onNavigate={closeDrawer} />

            <div className="drawer-account">
              {ready && user && (
                <>
                  <div className="account-identity">
                    <span className="avatar" aria-hidden="true">{initialOf(user.name)}</span>
                    <span>
                      <span className="account-name">{user.name}</span>
                      <span className="small muted">{ROLE_LABEL[user.role]}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={() => {
                      closeDrawer();
                      logout();
                    }}
                  >
                    <Icon name="signout" />
                    Sign out
                  </button>
                </>
              )}
              {ready && !user && (
                <>
                  <Link className="btn btn-block" href="/register" onClick={closeDrawer}>Join for free</Link>
                  <Link className="btn btn-secondary btn-block" href="/login" onClick={closeDrawer}>Sign in</Link>
                </>
              )}
            </div>
          </div>
        )}
      </dialog>
    </header>
  );
}
