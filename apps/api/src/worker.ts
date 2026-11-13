import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './workers/worker.module';

// Separate process for background jobs: video ingest, emails, certificate PDFs,
// progress flushing and payment reconciliation. Scale it independently of the API.
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  console.log('Worker started');
}

bootstrap();
