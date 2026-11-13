import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** S3 or Cloudflare R2 (set S3_ENDPOINT for R2 / MinIO). */
@Injectable()
export class StorageService {
  private readonly s3: S3Client;
  private readonly bucket: string;
  readonly configured: boolean;
  private readonly publicBaseUrl?: string;

  constructor(config: ConfigService) {
    const endpoint = config.get<string>('S3_ENDPOINT') || undefined;
    const accessKeyId = config.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('S3_SECRET_ACCESS_KEY');
    this.configured = !!(accessKeyId && secretAccessKey);
    this.bucket = config.get<string>('S3_BUCKET', 'courses-uploads');
    this.publicBaseUrl = config.get<string>('S3_PUBLIC_BASE_URL') || undefined;
    this.s3 = new S3Client({
      region: config.get<string>('S3_REGION', 'auto'),
      endpoint,
      forcePathStyle: !!endpoint,
      credentials: this.configured
        ? { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! }
        : undefined,
    });
  }

  presignPut(key: string, contentType: string, expiresIn = 900) {
    return getSignedUrl(
      this.s3,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }),
      { expiresIn },
    );
  }

  presignGet(key: string, expiresIn = 3600) {
    return getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      expiresIn,
    });
  }

  async put(key: string, body: Buffer, contentType: string) {
    await this.s3.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
    return this.publicBaseUrl ? `${this.publicBaseUrl}/${key}` : null;
  }
}
