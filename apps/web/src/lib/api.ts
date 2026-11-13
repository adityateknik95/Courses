export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Fetch for server components (public data, cached briefly). */
export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, `GET ${path} failed`);
  return res.json() as Promise<T>;
}

/**
 * Validates a post-login redirect so it can only point inside this site.
 * Rejects "//host" and "/\host" (both treated as other origins by browsers) and any control
 * character or backslash, since browsers strip tabs/newlines and "/\t/host" becomes "//host".
 */
export function safeNext(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || /[\u0000-\u001f\\]/.test(raw)) {
    return fallback;
  }
  return raw;
}

/** Appends ?next= to an auth page link only when there is a valid next. */
export function withNext(path: string, next: string | null | undefined) {
  const safe = safeNext(next, '');
  return safe ? `${path}?next=${encodeURIComponent(safe)}` : path;
}

const LEVEL_LABELS: Record<string, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};
export const levelLabel = (level: string) => LEVEL_LABELS[level] ?? level;

export function formatPrice(paise: number, currency = 'INR') {
  if (paise === 0) return 'Free';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(paise / 100);
}

export interface CourseCard {
  id: string;
  slug: string;
  title: string;
  pricePaise: number;
  currency: string;
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  language: string;
  thumbnailUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  instructor: { id: string; name: string };
  category: { name: string; slug: string } | null;
}

export interface LessonSummary {
  id: string;
  title: string;
  type: 'VIDEO' | 'ARTICLE' | 'QUIZ';
  position: number;
  durationSec: number;
  isPreview: boolean;
  videoStatus: string;
}

export interface CourseDetail extends CourseCard {
  description: string;
  status: string;
  enrolled: boolean;
  sections: { id: string; title: string; position: number; lessons: LessonSummary[] }[];
}

export interface CourseProgress {
  lessons: { lessonId: string; completed: boolean; lastPositionSec: number }[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
