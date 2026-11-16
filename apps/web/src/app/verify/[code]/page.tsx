import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/Badge';
import { serverGet } from '@/lib/api';

export const metadata: Metadata = { title: 'Verify certificate' };

interface Verified {
  verifyCode: string;
  issuedAt: string;
  fileUrl: string | null;
  learnerName: string;
  courseTitle: string;
  courseSlug: string;
  instructorName: string;
}

export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cert = await serverGet<Verified>(`/certificates/${encodeURIComponent(code)}`, 3600);
  if (!cert) {
    return (
      <div className="container auth-shell">
        <div className="card auth-card verify-card">
          <div className="auth-head">
            <h1 className="h2">Certificate not found</h1>
            <p className="muted">
              No certificate matches code <strong>{code}</strong>.
            </p>
          </div>
          <Link className="btn btn-secondary" href="/courses">Explore courses</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="container auth-shell">
      <div className="card auth-card verify-card cert-card">
        <Badge tone="certificate">Verified certificate</Badge>
        <div className="auth-head">
          <h1 className="h2">{cert.learnerName}</h1>
          <p>
            completed <Link href={`/courses/${cert.courseSlug}`}>{cert.courseTitle}</Link> by {cert.instructorName}
          </p>
        </div>
        <dl className="summary small">
          <dt>Issued</dt>
          <dd>{new Date(cert.issuedAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}</dd>
          <dt>Code</dt>
          <dd>{cert.verifyCode}</dd>
        </dl>
        {cert.fileUrl && <a className="btn btn-block" href={cert.fileUrl}>Download PDF</a>}
      </div>
    </div>
  );
}
