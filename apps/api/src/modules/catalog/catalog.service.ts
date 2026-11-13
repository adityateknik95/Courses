import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CourseStatus, Prisma, Role } from '@prisma/client';
import { randomBytes } from 'crypto';
import { AuthUser } from '../../common/decorators';
import { PrismaService } from '../../infra/prisma.service';
import {
  CreateCourseDto,
  CreateLessonDto,
  CreateSectionDto,
  ListCoursesQuery,
  UpdateCourseDto,
} from './catalog.dto';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const courseCard = {
  id: true,
  slug: true,
  title: true,
  pricePaise: true,
  currency: true,
  level: true,
  language: true,
  thumbnailUrl: true,
  ratingAvg: true,
  ratingCount: true,
  instructor: { select: { id: true, name: true } },
  category: { select: { name: true, slug: true } },
} satisfies Prisma.CourseSelect;

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  /**
   * Simple ILIKE search to start. Upgrade path: add a generated tsvector column with a GIN
   * index (see README) and query it with websearch_to_tsquery, then Meilisearch later.
   */
  async list(q: ListCoursesQuery) {
    const where: Prisma.CourseWhereInput = {
      status: CourseStatus.PUBLISHED,
      level: q.level,
      category: q.category ? { slug: q.category } : undefined,
      OR: q.query
        ? [
            { title: { contains: q.query, mode: 'insensitive' } },
            { description: { contains: q.query, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        select: courseCard,
        orderBy: [{ ratingCount: 'desc' }, { publishedAt: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.course.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async getBySlug(slug: string, user?: AuthUser) {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      select: {
        ...courseCard,
        description: true,
        status: true,
        instructorId: true,
        sections: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            title: true,
            position: true,
            lessons: {
              orderBy: { position: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                position: true,
                durationSec: true,
                isPreview: true,
                videoStatus: true,
              },
            },
          },
        },
      },
    });
    if (!course) throw new NotFoundException();
    const canSeeUnpublished =
      user && (user.role === Role.ADMIN || user.id === course.instructorId);
    if (course.status !== CourseStatus.PUBLISHED && !canSeeUnpublished) {
      throw new NotFoundException();
    }
    const enrolled = user
      ? !!(await this.prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: user.id, courseId: course.id } },
        }))
      : false;
    return { ...course, enrolled };
  }

  instructorCourses(user: AuthUser) {
    return this.prisma.course.findMany({
      where: { instructorId: user.id },
      orderBy: { updatedAt: 'desc' },
      select: { ...courseCard, status: true, updatedAt: true },
    });
  }

  create(user: AuthUser, dto: CreateCourseDto) {
    return this.prisma.course.create({
      data: {
        ...dto,
        instructorId: user.id,
        slug: `${slugify(dto.title)}-${randomBytes(3).toString('hex')}`,
      },
    });
  }

  async update(user: AuthUser, courseId: string, dto: UpdateCourseDto) {
    await this.assertCourseOwner(user, courseId);
    return this.prisma.course.update({ where: { id: courseId }, data: dto });
  }

  async submitForReview(user: AuthUser, courseId: string) {
    await this.assertCourseOwner(user, courseId);
    return this.prisma.course.update({
      where: { id: courseId },
      data: { status: CourseStatus.IN_REVIEW },
    });
  }

  async addSection(user: AuthUser, courseId: string, dto: CreateSectionDto) {
    await this.assertCourseOwner(user, courseId);
    const last = await this.prisma.section.aggregate({ where: { courseId }, _max: { position: true } });
    return this.prisma.section.create({
      data: { courseId, title: dto.title, position: (last._max.position ?? 0) + 1 },
    });
  }

  async addLesson(user: AuthUser, sectionId: string, dto: CreateLessonDto) {
    const section = await this.prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new NotFoundException();
    await this.assertCourseOwner(user, section.courseId);
    const last = await this.prisma.lesson.aggregate({ where: { sectionId }, _max: { position: true } });
    return this.prisma.lesson.create({
      data: { ...dto, sectionId, position: (last._max.position ?? 0) + 1 },
    });
  }

  async assertCourseOwner(user: AuthUser, courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { instructorId: true },
    });
    if (!course) throw new NotFoundException();
    if (user.role !== Role.ADMIN && course.instructorId !== user.id) throw new ForbiddenException();
  }

  async assertLessonOwner(user: AuthUser, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { section: { select: { courseId: true } } },
    });
    if (!lesson) throw new NotFoundException();
    await this.assertCourseOwner(user, lesson.section.courseId);
  }
}
