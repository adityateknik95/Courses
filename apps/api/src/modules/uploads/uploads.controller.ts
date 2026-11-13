import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Role, VideoStatus } from '@prisma/client';
import { SkipThrottle } from '@nestjs/throttler';
import { Queue } from 'bullmq';
import { IsIn, IsString, IsUUID, MaxLength } from 'class-validator';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { PrismaService } from '../../infra/prisma.service';
import { QUEUES, VideoJob } from '../../infra/queues';
import { StorageService } from '../../infra/storage.service';
import { VideoService } from '../../infra/video.service';
import { CatalogService } from '../catalog/catalog.service';

const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];

class PresignDto {
  @IsUUID()
  lessonId: string;

  @IsIn(VIDEO_TYPES)
  contentType: string;

  @IsString()
  @MaxLength(200)
  filename: string;
}

class CompleteDto {
  @IsUUID()
  lessonId: string;
}

/**
 * Upload flow: presign -> browser PUTs straight to S3 -> /uploads/complete -> video job
 * -> provider transcodes -> /webhooks/video marks the lesson READY.
 */
@Controller()
export class UploadsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly video: VideoService,
    private readonly catalog: CatalogService,
    @InjectQueue(QUEUES.video) private readonly videoQueue: Queue<VideoJob>,
  ) {}

  @Roles(Role.INSTRUCTOR)
  @Post('uploads/presign')
  async presign(@CurrentUser() user: AuthUser, @Body() dto: PresignDto) {
    if (!this.storage.configured) throw new ServiceUnavailableException('Storage is not configured');
    await this.catalog.assertLessonOwner(user, dto.lessonId);
    const safeName = dto.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `uploads/lessons/${dto.lessonId}/${randomUUID()}-${safeName}`;
    const url = await this.storage.presignPut(key, dto.contentType);
    await this.prisma.lesson.update({
      where: { id: dto.lessonId },
      data: { uploadKey: key, videoStatus: VideoStatus.UPLOADING },
    });
    return { url, key, method: 'PUT', headers: { 'content-type': dto.contentType } };
  }

  @Roles(Role.INSTRUCTOR)
  @Post('uploads/complete')
  async complete(@CurrentUser() user: AuthUser, @Body() dto: CompleteDto) {
    await this.catalog.assertLessonOwner(user, dto.lessonId);
    await this.prisma.lesson.update({
      where: { id: dto.lessonId },
      data: { videoStatus: VideoStatus.PROCESSING },
    });
    await this.videoQueue.add('ingest', { lessonId: dto.lessonId });
    return { ok: true };
  }

  @Public()
  @SkipThrottle()
  @Post('webhooks/video')
  @HttpCode(200)
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('mux-signature') sig?: string) {
    if (!req.rawBody || !this.video.verifyWebhook(req.rawBody, sig)) {
      throw new BadRequestException('Invalid signature');
    }
    const event = JSON.parse(req.rawBody.toString('utf8')) as {
      type: string;
      data: { id: string; duration?: number; playback_ids?: { id: string }[] };
    };
    if (event.type === 'video.asset.ready') {
      await this.prisma.lesson.updateMany({
        where: { videoAssetId: event.data.id },
        data: {
          videoStatus: VideoStatus.READY,
          playbackId: event.data.playback_ids?.[0]?.id,
          durationSec: Math.round(event.data.duration ?? 0),
        },
      });
    } else if (event.type === 'video.asset.errored') {
      await this.prisma.lesson.updateMany({
        where: { videoAssetId: event.data.id },
        data: { videoStatus: VideoStatus.FAILED },
      });
    }
    return { ok: true };
  }
}
