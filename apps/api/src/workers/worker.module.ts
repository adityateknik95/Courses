import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { InfraModule } from '../infra/infra.module';
import { EnrollmentModule } from '../modules/enrollment/enrollment.module';
import { PaymentsModule } from '../modules/payments/payments.module';
import { ProgressModule } from '../modules/progress/progress.module';
import {
  CertificateProcessor,
  EmailProcessor,
  MaintenanceProcessor,
  VideoProcessor,
} from './processors';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    InfraModule,
    EnrollmentModule,
    PaymentsModule,
    ProgressModule,
  ],
  providers: [EmailProcessor, VideoProcessor, CertificateProcessor, MaintenanceProcessor],
})
export class WorkerModule {}
