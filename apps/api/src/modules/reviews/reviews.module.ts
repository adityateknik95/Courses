import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { PrismaService } from '../../infra/prisma.service';

class ReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  comment?: string;
}

class PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;
}

@Injectable()
class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /** One review per learner per course (upsert). Course rating aggregate updated in the same tx. */
  async upsert(user: AuthUser, courseId: string, dto: ReviewDto) {
    const enrolled = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
    });
    if (!enrolled) throw new ForbiddenException('Only enrolled learners can review');

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.upsert({
        where: { userId_courseId: { userId: user.id, courseId } },
        create: { userId: user.id, courseId, ...dto },
        update: dto,
      });
      const agg = await tx.review.aggregate({
        where: { courseId },
        _avg: { rating: true },
        _count: true,
      });
      await tx.course.update({
        where: { id: courseId },
        data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
      });
      return review;
    });
  }

  list(courseId: string, page: number) {
    return this.prisma.review.findMany({
      where: { courseId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * 20,
      take: 20,
      select: { id: true, rating: true, comment: true, createdAt: true, user: { select: { name: true } } },
    });
  }
}

@Controller('courses/:id/reviews')
class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Public()
  @Get()
  list(@Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    return this.reviews.list(id, q.page);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDto,
  ) {
    return this.reviews.upsert(user, id, dto);
  }
}

@Module({ controllers: [ReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
