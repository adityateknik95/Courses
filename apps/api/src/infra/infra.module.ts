import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { EmailService } from './email.service';
import { PrismaService } from './prisma.service';
import { QUEUES, redisOptions } from './queues';
import { StorageService } from './storage.service';
import { VideoService } from './video.service';

export const REDIS = Symbol('REDIS');

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisOptions(config.getOrThrow('REDIS_URL')),
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: 1_000,
          removeOnFail: 5_000,
        },
      }),
    }),
    BullModule.registerQueue(...Object.values(QUEUES).map((name) => ({ name }))),
  ],
  providers: [
    PrismaService,
    StorageService,
    VideoService,
    EmailService,
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new Redis(redisOptions(config.getOrThrow('REDIS_URL'))),
    },
  ],
  exports: [PrismaService, StorageService, VideoService, EmailService, REDIS, BullModule],
})
export class InfraModule {}
