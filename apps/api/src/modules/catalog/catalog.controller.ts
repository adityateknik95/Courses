import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import {
  CreateCourseDto,
  CreateLessonDto,
  CreateSectionDto,
  ListCoursesQuery,
  UpdateCourseDto,
} from './catalog.dto';
import { CatalogService } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public()
  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Public()
  @Get('courses')
  list(@Query() q: ListCoursesQuery) {
    return this.catalog.list(q);
  }

  @Public()
  @Get('courses/:slug')
  get(@Param('slug') slug: string, @CurrentUser() user?: AuthUser) {
    return this.catalog.getBySlug(slug, user);
  }

  @Roles(Role.INSTRUCTOR)
  @Get('instructor/courses')
  mine(@CurrentUser() user: AuthUser) {
    return this.catalog.instructorCourses(user);
  }

  @Roles(Role.INSTRUCTOR)
  @Post('courses')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCourseDto) {
    return this.catalog.create(user, dto);
  }

  @Roles(Role.INSTRUCTOR)
  @Patch('courses/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.catalog.update(user, id, dto);
  }

  @Roles(Role.INSTRUCTOR)
  @Post('courses/:id/submit')
  submit(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.submitForReview(user, id);
  }

  @Roles(Role.INSTRUCTOR)
  @Post('courses/:id/sections')
  addSection(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSectionDto,
  ) {
    return this.catalog.addSection(user, id, dto);
  }

  @Roles(Role.INSTRUCTOR)
  @Post('sections/:id/lessons')
  addLesson(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.catalog.addLesson(user, id, dto);
  }
}
