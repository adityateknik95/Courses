import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { UploadsController } from './uploads.controller';

@Module({
  imports: [CatalogModule],
  controllers: [UploadsController],
})
export class UploadsModule {}
