import { Controller, Get, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CourseStatus, OrderStatus, Role } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { Roles } from '../../common/decorators';
import { PrismaService } from '../../infra/prisma.service';

class CourseStatusQuery {
  @IsOptional()
  @IsEnum(CourseStatus)
  status: CourseStatus = CourseStatus.IN_REVIEW;
}

@Roles(Role.ADMIN)
@Controller('admin')
class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('courses')
  courses(@Query() q: CourseStatusQuery) {
    return this.prisma.course.findMany({
      where: { status: q.status },
      orderBy: { updatedAt: 'asc' },
      select: { id: true, slug: true, title: true, status: true, updatedAt: true, instructor: { select: { name: true, email: true } } },
    });
  }

  @Post('courses/:id/approve')
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.prisma.course.update({
      where: { id },
      data: { status: CourseStatus.PUBLISHED, publishedAt: new Date() },
    });
  }

  @Post('courses/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string) {
    // TODO: store a rejection reason and notify the instructor
    return this.prisma.course.update({ where: { id }, data: { status: CourseStatus.DRAFT } });
  }

  @Get('stats')
  async stats() {
    const [users, courses, enrollments, revenue] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.course.count({ where: { status: CourseStatus.PUBLISHED } }),
      this.prisma.enrollment.count(),
      this.prisma.order.aggregate({ where: { status: OrderStatus.PAID }, _sum: { totalPaise: true } }),
    ]);
    return { users, publishedCourses: courses, enrollments, revenuePaise: revenue._sum.totalPaise ?? 0 };
  }
}

@Module({ controllers: [AdminController] })
export class AdminModule {}
