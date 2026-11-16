'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/Badge';
import { CourseCover } from '@/components/CourseCover';
import { EmptyState } from '@/components/EmptyState';
import { GateCard } from '@/components/GateCard';
import { PageHeader } from '@/components/PageHeader';
import { Skeleton } from '@/components/Skeleton';
import { withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Enrollment {
  courseId: string;
  progressPercent: number;
  course: { slug: string; title: string; instructor: { name: string } };
}

interface Certificate {
  id: string;
  verifyCode: string;
  issuedAt: string;
  fileUrl: string | null;
  course: { title: string; slug: string };
}

type Tab = 'progress' | 'completed' | 'certificates';
const TABS: { key: Tab; label: string }[] = [
  { key: 'progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'certificates', label: 'Certificates' },
];

function CertificateCard({ cert }: { cert: Certificate }) {
  const [copyStatus, setCopyStatus] = useState('');
  const [copyError, setCopyError] = useState<string | null>(null);
  const verifyPath = `/verify/${cert.verifyCode}`;

  const copy = async () => {
    const url = `${window.location.origin}${verifyPath}`;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('Link copied');
      setTimeout(() => setCopyStatus(''), 3000);
    } catch {
      setCopyError(`Could not copy automatically. The link is ${url}`);
    }
  };

  return (
    <div className="card cert-card">
      <Badge tone="certificate">Certificate</Badge>
      <h3>{cert.course.title}</h3>
      <span className="small muted">
        Issued {new Date(cert.issuedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
      </span>
      <div className="actions">
        <Link className="btn btn-sm" href={verifyPath}>View</Link>
        {cert.fileUrl && (
          <a className="btn btn-secondary btn-sm" href={cert.fileUrl} download>Download PDF</a>
        )}
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
          Copy link
        </button>
      </div>
      <p role="status" className="small done">{copyStatus}</p>
      {copyError && <p role="alert" className="small error">{copyError}</p>}
    </div>
  );
}

function EnrollmentRow({ e }: { e: Enrollment }) {
  const finished = e.progressPercent >= 100;
  return (
    <li className="card enroll-row">
      <div className="enroll-thumb">
        <CourseCover title={e.course.title} />
      </div>
      <div className="enroll-info">
        <h3>
          <Link href={`/courses/${e.course.slug}`}>{e.course.title}</Link>
        </h3>
        <span className="small muted">{e.course.instructor.name}</span>
        <div className="progress-row">
          <progress
            className="course-progress"
            max={100}
            value={e.progressPercent}
            aria-label={`Course progress, ${e.progressPercent} percent`}
          />
          <span className="small muted" aria-hidden="true">{e.progressPercent}% complete</span>
        </div>
      </div>
      <Link className={finished ? 'btn btn-secondary' : 'btn'} href={`/learn/${e.course.slug}`}>
        {finished ? 'Review' : 'Continue'}
        <span className="sr-only"> {e.course.title}</span>
      </Link>
    </li>
  );
}

export default function MyCoursesPage() {
  const { user, ready, api } = useAuth();
  const [items, setItems] = useState<Enrollment[] | null>(null);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [tab, setTab] = useState<Tab>('progress');
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ progress: null, completed: null, certificates: null });

  useEffect(() => {
    if (!user) return;
    api<Enrollment[]>('/me/enrollments').then(setItems);
    api<Certificate[]>('/me/certificates').then(setCerts);
  }, [user, api]);

  // "#certificates" (from the header and the completion panel) opens the Certificates tab.
  useEffect(() => {
    const sync = () => window.location.hash === '#certificates' && setTab('certificates');
    const onHeader = (e: Event) => (e as CustomEvent<string>).detail === 'certificates' && setTab('certificates');
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('courses:hash', onHeader);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('courses:hash', onHeader);
    };
  }, []);

  if (!ready) {
    return (
      <div className="container page">
        <Skeleton label="Loading your courses" />
      </div>
    );
  }
  if (!user) {
    return (
      <GateCard
        title="My learning"
        actions={
          <>
            <Link className="btn" href={withNext('/login', '/my-courses')}>Sign in</Link>
            <Link className="btn btn-secondary" href={withNext('/register', '/my-courses')}>Create account</Link>
          </>
        }
      >
        <p>Sign in to see your courses and certificates.</p>
      </GateCard>
    );
  }

  const inProgress = items?.filter((e) => e.progressPercent < 100) ?? [];
  const completed = items?.filter((e) => e.progressPercent >= 100) ?? [];
  const counts: Record<Tab, number> = { progress: inProgress.length, completed: completed.length, certificates: certs.length };

  const select = (t: Tab) => {
    setTab(t);
    history.replaceState(null, '', t === 'certificates' ? '#certificates' : window.location.pathname);
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.key === tab);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % TABS.length
      : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? TABS.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    select(TABS[next].key);
    tabRefs.current[TABS[next].key]?.focus();
  };

  const list = tab === 'progress' ? inProgress : completed;

  return (
    <div className="container page">
      <PageHeader
        title="My learning"
        description="Pick up where you left off, review finished courses and share your certificates."
        actions={<Link className="btn btn-secondary" href="/courses">Explore courses</Link>}
      />

      <div role="tablist" aria-label="My learning" className="tabs" onKeyDown={onKeyDown}>
        {TABS.map((t) => (
          <button
            key={t.key}
            ref={(el) => {
              tabRefs.current[t.key] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            className="tab"
            onClick={() => select(t.key)}
          >
            {t.label}
            {items !== null && <span className="tab-count">{counts[t.key]}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {items === null ? (
          <Skeleton label="Loading your courses" />
        ) : tab === 'certificates' ? (
          certs.length === 0 ? (
            <EmptyState title="No certificates yet">
              <p className="muted">Finish every lesson in a course to earn its certificate.</p>
            </EmptyState>
          ) : (
            <div className="card-grid">
              {certs.map((c) => (
                <CertificateCard key={c.id} cert={c} />
              ))}
            </div>
          )
        ) : list.length === 0 ? (
          <EmptyState title={tab === 'progress' ? 'Nothing in progress' : 'No finished courses yet'}>
            <p className="muted">
              {items.length === 0 ? 'You have not enrolled in any courses yet.' : tab === 'progress' ? 'You have finished every course you started.' : 'Courses you finish will show up here.'}
            </p>
            {items.length === 0 && <Link className="btn" href="/courses">Explore courses</Link>}
          </EmptyState>
        ) : (
          <ul className="enroll-list">
            {list.map((e) => (
              <EnrollmentRow key={e.courseId} e={e} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
