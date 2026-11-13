import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { VideoStatus } from '@prisma/client';
import { Job, Queue } from 'bullmq';
import { randomBytes } from 'crypto';
import PDFDocument from 'pdfkit';
import { EmailService } from '../infra/email.service';
import { PrismaService } from '../infra/prisma.service';
import { CertificateJob, EmailJob, QUEUES, VideoJob } from '../infra/queues';
import { StorageService } from '../infra/storage.service';
import { VideoService } from '../infra/video.service';
import { PaymentsService } from '../modules/payments/payments.service';
import { ProgressService } from '../modules/progress/progress.service';

@Processor(QUEUES.email, { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  constructor(private readonly email: EmailService) {
    super();
  }

  async process(job: Job<EmailJob>) {
    await this.email.send(job.data);
  }
}

@Processor(QUEUES.video, { concurrency: 2 })
export class VideoProcessor extends WorkerHost {
  private readonly logger = new Logger(VideoProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly video: VideoService,
  ) {
    super();
  }

  async process(job: Job<VideoJob>) {
    const lesson = await this.prisma.lesson.findUniqueOrThrow({ where: { id: job.data.lessonId } });
    if (!lesson.uploadKey) throw new Error(`Lesson ${lesson.id} has no upload`);

    if (!this.video.enabled) {
      // Dev mode: no transcoding, the player streams the raw file from S3.
      this.logger.log(`Video provider disabled; marking lesson ${lesson.id} READY`);
      await this.prisma.lesson.update({ where: { id: lesson.id }, data: { videoStatus: VideoStatus.READY } });
      return;
    }
    const inputUrl = await this.storage.presignGet(lesson.uploadKey, 6 * 3600);
    const { assetId } = await this.video.createAsset(inputUrl, lesson.id);
    // Lesson becomes READY when the provider calls POST /webhooks/video.
    await this.prisma.lesson.update({ where: { id: lesson.id }, data: { videoAssetId: assetId } });
  }
}

@Processor(QUEUES.certificate)
export class CertificateProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    @InjectQueue(QUEUES.email) private readonly emailQueue: Queue<EmailJob>,
  ) {
    super();
  }

  async process(job: Job<CertificateJob>) {
    const { userId, courseId } = job.data;
    const existing = await this.prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) return;

    const [user, course] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      this.prisma.course.findUniqueOrThrow({ where: { id: courseId }, include: { instructor: true } }),
    ]);
    const verifyCode = randomBytes(6).toString('hex').toUpperCase();
    const issuedAt = new Date();

    let fileUrl: string | null = null;
    if (this.storage.configured) {
      const pdf = await renderCertificate({
        learner: user.name,
        course: course.title,
        instructor: course.instructor.name,
        issuedAt,
        verifyCode,
      });
      fileUrl = await this.storage.put(`certificates/${verifyCode}.pdf`, pdf, 'application/pdf');
    }

    await this.prisma.$transaction([
      this.prisma.certificate.create({ data: { userId, courseId, verifyCode, fileUrl, issuedAt } }),
      this.prisma.notification.create({
        data: { userId, type: 'CERTIFICATE_ISSUED', payload: { courseId, verifyCode } },
      }),
    ]);
    await this.emailQueue.add('certificate', {
      to: user.email,
      subject: `Your certificate for ${course.title}`,
      html: `<p>Congratulations ${user.name}!</p><p>Verification code: <b>${verifyCode}</b></p>`,
    });
  }
}

/** Repeating housekeeping jobs. */
@Processor(QUEUES.maintenance)
export class MaintenanceProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    private readonly progress: ProgressService,
    private readonly payments: PaymentsService,
    @InjectQueue(QUEUES.maintenance) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await this.queue.upsertJobScheduler('progress-flush', { every: 30_000 }, { name: 'progress-flush' });
    await this.queue.upsertJobScheduler('payments-reconcile', { every: 5 * 60_000 }, { name: 'payments-reconcile' });
  }

  async process(job: Job) {
    switch (job.name) {
      case 'progress-flush': {
        const n = await this.progress.flush();
        if (n) this.logger.log(`Flushed ${n} progress rows`);
        return;
      }
      case 'payments-reconcile':
        return this.payments.reconcilePending().catch((e: Error) => {
          // Not configured locally is fine; anything else should retry.
          if (!/not configured/i.test(e.message)) throw e;
        });
    }
  }
}

function renderCertificate(d: {
  learner: string;
  course: string;
  instructor: string;
  issuedAt: Date;
  verifyCode: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 60 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(14).fillColor('#555').text('CERTIFICATE OF COMPLETION', { align: 'center' });
    doc.moveDown(2).fontSize(36).fillColor('#111').text(d.learner, { align: 'center' });
    doc.moveDown().fontSize(14).fillColor('#555').text('has successfully completed', { align: 'center' });
    doc.moveDown().fontSize(24).fillColor('#111').text(d.course, { align: 'center' });
    doc.moveDown(2).fontSize(12).fillColor('#555').text(`Instructor: ${d.instructor}`, { align: 'center' });
    doc.text(`Issued: ${d.issuedAt.toDateString()}`, { align: 'center' });
    doc.text(`Verify at /verify/${d.verifyCode}`, { align: 'center' });
    doc.end();
  });
}
