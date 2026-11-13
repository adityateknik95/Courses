import type { RedisOptions } from 'ioredis';

export const QUEUES = {
  email: 'email',
  certificate: 'certificate',
  video: 'video',
  maintenance: 'maintenance',
} as const;

export interface EmailJob {
  to: string;
  subject: string;
  html: string;
}

export interface CertificateJob {
  userId: string;
  courseId: string;
}

export interface VideoJob {
  lessonId: string;
}

/** BullMQ wants ioredis options rather than a URL. */
export function redisOptions(url: string): RedisOptions {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: u.pathname.length > 1 ? Number(u.pathname.slice(1)) : 0,
    tls: u.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}
