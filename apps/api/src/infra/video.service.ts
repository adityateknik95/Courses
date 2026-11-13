import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';

/**
 * Video platform adapter (Mux). Swap the internals for Cloudflare Stream if you prefer;
 * the rest of the app only uses createAsset / playbackUrl / verifyWebhook.
 *
 * When MUX_TOKEN_ID is empty (local dev), the app skips transcoding and plays the raw
 * upload straight from S3 via a presigned URL.
 */
@Injectable()
export class VideoService {
  private readonly tokenId?: string;
  private readonly tokenSecret?: string;
  private readonly webhookSecret?: string;
  private readonly signingKeyId?: string;
  private readonly signingPrivateKey?: string;

  constructor(config: ConfigService) {
    this.tokenId = config.get('MUX_TOKEN_ID') || undefined;
    this.tokenSecret = config.get('MUX_TOKEN_SECRET') || undefined;
    this.webhookSecret = config.get('MUX_WEBHOOK_SECRET') || undefined;
    this.signingKeyId = config.get('MUX_SIGNING_KEY_ID') || undefined;
    const b64 = config.get<string>('MUX_SIGNING_PRIVATE_KEY_BASE64');
    this.signingPrivateKey = b64 ? Buffer.from(b64, 'base64').toString('utf8') : undefined;
  }

  get enabled() {
    return !!(this.tokenId && this.tokenSecret);
  }

  /** Ask Mux to pull the file from inputUrl and transcode it to HLS. */
  async createAsset(inputUrl: string, passthrough: string): Promise<{ assetId: string }> {
    const res = await fetch('https://api.mux.com/video/v1/assets', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization:
          'Basic ' + Buffer.from(`${this.tokenId}:${this.tokenSecret}`).toString('base64'),
      },
      body: JSON.stringify({ input: [{ url: inputUrl }], playback_policy: ['signed'], passthrough }),
    });
    if (!res.ok) throw new Error(`Mux createAsset failed: ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { data: { id: string } };
    return { assetId: json.data.id };
  }

  /** Short-lived signed HLS URL, so a copied link stops working quickly. */
  playbackUrl(playbackId: string, ttlSeconds = 60 * 60 * 4): string {
    if (!this.signingKeyId || !this.signingPrivateKey) {
      throw new Error('MUX_SIGNING_KEY_ID / MUX_SIGNING_PRIVATE_KEY_BASE64 not set');
    }
    const token = jwt.sign({ sub: playbackId, aud: 'v' }, this.signingPrivateKey, {
      algorithm: 'RS256',
      keyid: this.signingKeyId,
      expiresIn: ttlSeconds,
    });
    return `https://stream.mux.com/${playbackId}.m3u8?token=${token}`;
  }

  /** Mux-Signature header: "t=<ts>,v1=<hmac>" over "<ts>.<raw body>". */
  verifyWebhook(rawBody: Buffer, header?: string): boolean {
    if (!this.webhookSecret || !header) return false;
    const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
    if (!parts.t || !parts.v1) return false;
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
    const expected = createHmac('sha256', this.webhookSecret)
      .update(`${parts.t}.${rawBody.toString('utf8')}`)
      .digest('hex');
    return safeEqual(expected, parts.v1);
  }
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
