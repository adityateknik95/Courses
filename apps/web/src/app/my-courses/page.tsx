'use client';

import { CourseCover } from '@/components/CourseCover';
import Link from 'next/link';
import { useEffect, useState } from 'react';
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
    <div className="card certificate">
      <span className="reward-pill">Certificate</span>
      <h3>{cert.course.title}</h3>
      <span className="muted">
        Issued {new Date(cert.issuedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
      </span>
      <div className="actions">
        <Link className="btn" href={verifyPath}>View</Link>
        {cert.fileUrl && (
          <a className="btn secondary" href={cert.fileUrl} download>Download PDF</a>
        )}
        <button type="button" className="btn secondary" onClick={copy}>
          Copy link
        </button>
      </div>
      <p role="status" className="done">{copyStatus}</p>
      {copyError && <p role="alert" className="error">{copyError}</p>}
    </div>
  );
}

export default function MyCoursesPage() {
  const { user, ready, api } = useAuth();
  const [items, setItems] = useState<Enrollment[] | null>(null);
  const [certs, setCerts] = useState<Certificate[]>([]);

  useEffect(() => {
    if (!user) return;
    api<Enrollment[]>('/me/enrollments').then(setItems);
    api<Certificate[]>('/me/certificates').then(setCerts);
  }, [user, api]);

  if (!ready) return <Skeleton label="Loading your courses" />;
  if (!user) {
    return (
      <div className="card gate">
        <h1>My learning</h1>
        <p>Sign in to see your courses and certificates.</p>
        <div className="actions">
          <Link className="btn" href={withNext('/login', '/my-courses')}>Sign in</Link>
          <Link className="btn secondary" href={withNext('/register', '/my-courses')}>Create account</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1>My learning</h1>
      {items === null ? (
        <Skeleton label="Loading your courses" />
      ) : items.length === 0 ? (
        <div className="card gate">
          <p>You have not enrolled in any courses yet.</p>
          <div className="actions">
            <Link className="btn" href="/courses">Browse courses</Link>
          </div>
        </div>
      ) : (
        <div className="grid">
          {items.map((e, i) => (
            <div key={e.courseId} className="card course-card reveal" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
              <div className="cover-wrap"><CourseCover title={e.course.title} /></div>
              <div className="card-body">
                <h3><Link href={`/courses/${e.course.slug}`}>{e.course.title}</Link></h3>
                <span className="muted">{e.course.instructor.name}</span>
                <progress
                  className="course-progress"
                  max={100}
                  value={e.progressPercent}
                  aria-label={`Course progress, ${e.progressPercent} percent`}
                />
                <span className="muted" aria-hidden="true">{e.progressPercent}% complete</span>
                <Link className="btn" href={`/learn/${e.course.slug}`}>Continue</Link>
              </div>
            </div>
          ))}
        </div>
      )}
      {certs.length > 0 && (
        <section id="certificates" aria-labelledby="certificates-title" style={{ marginTop: 32 }}>
          <h2 id="certificates-title">Certificates</h2>
          <div className="grid">
            {certs.map((c) => (
              <CertificateCard key={c.id} cert={c} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
