import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CourseStatus, LessonType, VideoStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { AuthUser } from '../../common/decorators';
import { REDIS } from '../../infra/infra.module';
import { PrismaService } from '../../infra/prisma.service';
import { CertificateJob, QUEUES } from '../../infra/queues';
import { StorageService } from '../../infra/storage.service';
import { VideoService } from '../../infra/video.service';
import { EnrollmentService } from '../enrollment/enrollment.service';

const PENDING_KEY = 'progress:pending';

@Injectable()
export class ProgressService {
  private readonly logger = new Logger(ProgressService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollment: EnrollmentService,
    private readonly storage: StorageService,
    private readonly video: VideoService,
    @Inject(REDIS) private readonly redis: Redis,
    @InjectQueue(QUEUES.certificate) private readonly certQueue: Queue<CertificateJob>,
  ) {}

  /**
   * GET /lessons/:id/playback: access check, then a short-lived URL (or article body / quiz).
   * Public route: guests may play preview lessons of published courses. Everything else
   * needs enrollment (or being the course's instructor / an admin).
   */
  async playback(user: AuthUser | undefined, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        section: { select: { courseId: true, course: { select: { status: true } } } },
        quiz: {
          include: {
            questions: { orderBy: { position: 'asc' }, select: { id: true, prompt: true, options: true } },
          },
        },
      },
    });
    if (!lesson) throw new NotFoundException();

    // Previews of drafts stay private, so an unpublished course isn't leaked through its lessons.
    const openPreview = lesson.isPreview && lesson.section.course.status === CourseStatus.PUBLISHED;
    if (!openPreview) {
      if (!user) throw new UnauthorizedException('Sign in to watch this lesson');
      if (!(await this.enrollment.hasAccess(user, lesson.section.courseId))) {
        throw new ForbiddenException('Enroll to watch this lesson');
      }
    }

    const progress = user
      ? await this.prisma.lessonProgress.findUnique({
          where: { userId_lessonId: { userId: user.id, lessonId } },
        })
      : null;
    const base = {
      id: lesson.id,
      type: lesson.type,
      title: lesson.title,
      lastPositionSec: progress?.lastPositionSec ?? 0,
      completed: !!progress?.completedAt,
    };

    if (lesson.type === LessonType.ARTICLE) return { ...base, body: lesson.body };
    if (lesson.type === LessonType.QUIZ) {
      // Answers are never sent to the client.
      return { ...base, quiz: lesson.quiz && { id: lesson.quiz.id, questions: lesson.quiz.questions } };
    }
    if (lesson.videoStatus !== VideoStatus.READY) return { ...base, videoStatus: lesson.videoStatus };

    let url: string | null = null;
    if (this.video.enabled && lesson.playbackId) url = this.video.playbackUrl(lesson.playbackId);
    else if (lesson.uploadKey && this.storage.configured) url = await this.storage.presignGet(lesson.uploadKey);
    return { ...base, videoStatus: lesson.videoStatus, url, hls: this.video.enabled };
  }

  /** Per-lesson state for one course, so the player can resume and tick completed lessons. */
  async courseProgress(user: AuthUser, courseId: string) {
    if (!(await this.enrollment.hasAccess(user, courseId))) {
      throw new ForbiddenException('Enroll to access this course');
    }
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId: user.id, lesson: { section: { courseId } } },
      select: { lessonId: true, completedAt: true, lastPositionSec: true },
    });
    return {
      lessons: rows.map((r) => ({
        lessonId: r.lessonId,
        completed: !!r.completedAt,
        lastPositionSec: r.lastPositionSec,
      })),
    };
  }

  /**
   * Heartbeat every 15-30s from the player. Positions are buffered in a Redis hash and
   * flushed in batches by the worker. Completion is written straight to Postgres so it is
   * never lost and can trigger the certificate.
   */
  async heartbeat(user: AuthUser, lessonId: string, positionSec: number, completed?: boolean) {
    const courseId = await this.courseIdForLesson(lessonId);
    if (!(await this.enrollment.hasAccess(user, courseId))) throw new ForbiddenException();

    await this.redis.hset(PENDING_KEY, `${user.id}:${lessonId}`, String(positionSec));
    if (completed) await this.markComplete(user.id, lessonId, courseId);
    return { ok: true };
  }

  async submitQuiz(user: AuthUser, quizId: string, answers: number[]) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { position: 'asc' } }, lesson: { include: { section: true } } },
    });
    if (!quiz) throw new NotFoundException();
    const courseId = quiz.lesson.section.courseId;
    if (!(await this.enrollment.hasAccess(user, courseId))) throw new ForbiddenException();
    if (answers.length !== quiz.questions.length) {
      throw new BadRequestException(`Expected ${quiz.questions.length} answers`);
    }
    // Which questions were right or wrong, without revealing the correct option.
    const results = quiz.questions.map((q, i) => ({ questionId: q.id, correct: q.answerIndex === answers[i] }));
    const correct = results.filter((r) => r.correct).length;
    const score = quiz.questions.length ? Math.round((correct / quiz.questions.length) * 100) : 100;
    await this.prisma.quizAttempt.create({ data: { quizId, userId: user.id, answers, score } });
    const passed = score >= quiz.passScore;
    if (passed) await this.markComplete(user.id, quiz.lessonId, courseId);
    return { score, passed, correct, total: quiz.questions.length, passScore: quiz.passScore, results };
  }

  private async markComplete(userId: string, lessonId: string, courseId: string) {
    await this.prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: { userId, lessonId, completedAt: new Date() },
      update: { completedAt: new Date() },
    });

    const [total, done] = await Promise.all([
      this.prisma.lesson.count({ where: { section: { courseId } } }),
      this.prisma.lessonProgress.count({
        where: { userId, completedAt: { not: null }, lesson: { section: { courseId } } },
      }),
    ]);
    if (total > 0 && done >= total) {
      // jobId dedupes repeat completions. BullMQ ids may not contain ':'.
      await this.certQueue.add('issue', { userId, courseId }, { jobId: `cert-${userId}-${courseId}` });
    }
  }

  private async courseIdForLesson(lessonId: string): Promise<string> {
    const key = `lesson:course:${lessonId}`;
    const cached = await this.redis.get(key);
    if (cached) return cached;
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { section: { select: { courseId: true } } },
    });
    if (!lesson) throw new NotFoundException();
    await this.redis.set(key, lesson.section.courseId, 'EX', 3600);
    return lesson.section.courseId;
  }

  /** Worker job: move buffered positions into Postgres in one statement. */
  async flush() {
    const batchKey = `progress:flushing:${Date.now()}`;
    try {
      await this.redis.rename(PENDING_KEY, batchKey); // atomic: new heartbeats go to a fresh hash
    } catch {
      return 0; // nothing pending
    }
    const entries = Object.entries(await this.redis.hgetall(batchKey));
    const userIds: string[] = [];
    const lessonIds: string[] = [];
    const positions: number[] = [];
    for (const [field, pos] of entries) {
      const [userId, lessonId] = field.split(':');
      userIds.push(userId);
      lessonIds.push(lessonId);
      positions.push(Number(pos));
    }

    try {
      await this.prisma.$executeRaw`
        INSERT INTO "LessonProgress" ("userId", "lessonId", "lastPositionSec", "updatedAt")
        SELECT u, l, p, now()
        FROM UNNEST(${userIds}::text[], ${lessonIds}::text[], ${positions}::int[]) AS t(u, l, p)
        ON CONFLICT ("userId", "lessonId")
        DO UPDATE SET "lastPositionSec" = EXCLUDED."lastPositionSec", "updatedAt" = now()`;
    } catch (e) {
      // One bad row (e.g. a deleted lesson) fails the batch; fall back to row by row.
      this.logger.warn(`Batch flush failed, retrying per row: ${(e as Error).message}`);
      for (let i = 0; i < userIds.length; i++) {
        await this.prisma.lessonProgress
          .upsert({
            where: { userId_lessonId: { userId: userIds[i], lessonId: lessonIds[i] } },
            create: { userId: userIds[i], lessonId: lessonIds[i], lastPositionSec: positions[i] },
            update: { lastPositionSec: positions[i] },
          })
          .catch(() => undefined);
      }
    }
    await this.redis.del(batchKey);
    return entries.length;
  }
}
