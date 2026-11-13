const STATUS: Record<string, { text: string; tone: 'neutral' | 'info' | 'success' | 'danger' }> = {
  DRAFT: { text: 'Draft', tone: 'neutral' },
  IN_REVIEW: { text: 'In review', tone: 'info' },
  PUBLISHED: { text: 'Live', tone: 'success' },
  // The API has no REJECTED status yet (reject moves a course back to DRAFT); ready for when it does.
  REJECTED: { text: 'Rejected', tone: 'danger' },
  ARCHIVED: { text: 'Archived', tone: 'neutral' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { text: status, tone: 'neutral' as const };
  return <span className={`badge badge-${s.tone}`}>{s.text}</span>;
}
