import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { EnrollmentService } from './enrollment.service';

@Controller()
export class EnrollmentController {
  constructor(private readonly enrollment: EnrollmentService) {}

  @Get('me/enrollments')
  mine(@CurrentUser() user: AuthUser) {
    return this.enrollment.mine(user.id);
  }

  /** Free courses only; paid courses go through POST /orders. */
  @Post('courses/:id/enroll')
  enroll(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.enrollment.enrollFree(user, id);
  }
}
