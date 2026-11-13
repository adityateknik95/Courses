import { Controller, Get, Module, NotFoundException, Param } from '@nestjs/common';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { PrismaService } from '../../infra/prisma.service';

/** Certificates are issued by the worker (see workers/certificate.processor.ts). */
@Controller()
class CertificatesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me/certificates')
  mine(@CurrentUser() user: AuthUser) {
    return this.prisma.certificate.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: 'desc' },
      include: { course: { select: { title: true, slug: true } } },
    });
  }

  /** Public verification; the web app renders it at /verify/:code. */
  @Public()
  @Get('certificates/:code')
  async verify(@Param('code') code: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { verifyCode: code.toUpperCase() },
      include: {
        user: { select: { name: true } },
        course: { select: { title: true, slug: true, instructor: { select: { name: true } } } },
      },
    });
    if (!cert) throw new NotFoundException('Certificate not found');
    return {
      verifyCode: cert.verifyCode,
      issuedAt: cert.issuedAt,
      fileUrl: cert.fileUrl,
      learnerName: cert.user.name,
      courseTitle: cert.course.title,
      courseSlug: cert.course.slug,
      instructorName: cert.course.instructor.name,
    };
  }
}

@Module({ controllers: [CertificatesController] })
export class CertificatesModule {}
