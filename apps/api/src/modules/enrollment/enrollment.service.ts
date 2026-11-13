import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CourseStatus, EnrollmentSource, Role } from '@prisma/client';
import type Redis from 'ioredis';
import { AuthUser } from '../../common/decorators';
import { REDIS } from '../../infra/infra.module';
import { PrismaService } from '../../infra/prisma.service';

const ACCESS_TTL_SEC = 600;

@Injectable()
export class EnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  /**
   * Enrolled learners, the course's instructor and admins have access.
   * Cached in Redis because the player calls this on every progress heartbeat.
   */
  async hasAccess(user: AuthUser, courseId: string): Promise<boolean> {
    if (user.role === Role.ADMIN) return true;
    const key = `access:${user.id}:${courseId}`;
    const cached = await this.redis.get(key);
    if (cached !== null) return cached === '1';

    const [enrollment, course] = await Promise.all([
      this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId } },
        select: { id: true },
      }),
      this.prisma.course.findUnique({ where: { id: courseId }, select: { instructorId: true } }),
    ]);
    const ok = !!enrollment || course?.instructorId === user.id;
    await this.redis.set(key, ok ? '1' : '0', 'EX', ok ? ACCESS_TTL_SEC : 30);
    return ok;
  }

  /** Call after granting or revoking access so the cache doesn't lag. */
  async invalidateAccess(userId: string, courseId: string) {
    await this.redis.del(`access:${userId}:${courseId}`);
  }

  async enrollFree(user: AuthUser, courseId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course || course.status !== CourseStatus.PUBLISHED) throw new NotFoundException();
    if (course.pricePaise > 0) throw new BadRequestException('This course is paid; create an order');
    const enrollment = await this.prisma.enrollment.upsert({
      where: { userId_courseId: { userId: user.id, courseId } },
      create: { userId: user.id, courseId, source: EnrollmentSource.FREE },
      update: {},
    });
    await this.invalidateAccess(user.id, courseId);
    return enrollment;
  }

  async mine(userId: string) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId },
      orderBy: { enrolledAt: 'desc' },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            thumbnailUrl: true,
            instructor: { select: { name: true } },
            _count: { select: { sections: true } },
          },
        },
      },
    });

    // Completion percentage per course in two grouped queries.
    const courseIds = enrollments.map((e) => e.courseId);
    const [totals, done] = await Promise.all([
      this.prisma.lesson.groupBy({
        by: ['sectionId'],
        where: { section: { courseId: { in: courseIds } } },
        _count: true,
      }),
      this.prisma.lessonProgress.findMany({
        where: { userId, completedAt: { not: null }, lesson: { section: { courseId: { in: courseIds } } } },
        select: { lesson: { select: { section: { select: { courseId: true } } } } },
      }),
    ]);
    const sections = await this.prisma.section.findMany({
      where: { courseId: { in: courseIds } },
      select: { id: true, courseId: true },
    });
    const sectionCourse = new Map(sections.map((s) => [s.id, s.courseId]));
    const totalByCourse = new Map<string, number>();
    for (const t of totals) {
      const c = sectionCourse.get(t.sectionId)!;
      totalByCourse.set(c, (totalByCourse.get(c) ?? 0) + t._count);
    }
    const doneByCourse = new Map<string, number>();
    for (const d of done) {
      const c = d.lesson.section.courseId;
      doneByCourse.set(c, (doneByCourse.get(c) ?? 0) + 1);
    }

    return enrollments.map((e) => {
      const total = totalByCourse.get(e.courseId) ?? 0;
      const completed = doneByCourse.get(e.courseId) ?? 0;
      return {
        courseId: e.courseId,
        enrolledAt: e.enrolledAt,
        course: e.course,
        progressPercent: total ? Math.round((completed / total) * 100) : 0,
      };
    });
  }
}
