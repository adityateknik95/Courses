import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { QuizAttemptDto, UpdateProgressDto } from './progress.dto';
import { ProgressService } from './progress.service';

@Controller()
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('courses/:id/progress')
  courseProgress(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.progress.courseProgress(user, id);
  }

  @Get('lessons/:id/playback')
  playback(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.progress.playback(user, id);
  }

  @SkipThrottle()
  @Put('lessons/:id/progress')
  heartbeat(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProgressDto,
  ) {
    return this.progress.heartbeat(user, id, dto.positionSec, dto.completed);
  }

  @Post('quizzes/:id/attempts')
  quiz(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuizAttemptDto,
  ) {
    return this.progress.submitQuiz(user, id, dto.answers);
  }
}
