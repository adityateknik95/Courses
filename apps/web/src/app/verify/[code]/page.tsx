import type { Metadata } from 'next';
import Link from 'next/link';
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
      <div className="card">
        <h1>Not found</h1>
        <p>No certificate matches code <b>{code}</b>.</p>
      </div>
    );
  }
  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <p className="muted">Verified certificate · {cert.verifyCode}</p>
      <h1 style={{ margin: 0 }}>{cert.learnerName}</h1>
      <p>
        completed <Link href={`/courses/${cert.courseSlug}`}>{cert.courseTitle}</Link> by {cert.instructorName}
      </p>
      <p className="muted">Issued {new Date(cert.issuedAt).toDateString()}</p>
      {cert.fileUrl && <a className="btn" href={cert.fileUrl}>Download PDF</a>}
    </div>
  );
}
