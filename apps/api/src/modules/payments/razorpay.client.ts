import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { safeEqual } from '../../infra/video.service';

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
}

/** Thin REST client so we don't depend on the SDK. */
@Injectable()
export class RazorpayClient {
  readonly keyId?: string;
  private readonly keySecret?: string;
  private readonly webhookSecret?: string;

  constructor(config: ConfigService) {
    this.keyId = config.get('RAZORPAY_KEY_ID') || undefined;
    this.keySecret = config.get('RAZORPAY_KEY_SECRET') || undefined;
    this.webhookSecret = config.get('RAZORPAY_WEBHOOK_SECRET') || undefined;
  }

  get configured() {
    return !!(this.keyId && this.keySecret);
  }

  async createOrder(amountPaise: number, currency: string, receipt: string) {
    return this.call<{ id: string }>('POST', '/orders', { amount: amountPaise, currency, receipt });
  }

  async orderPayments(providerOrderId: string) {
    const res = await this.call<{ items: RazorpayPayment[] }>(
      'GET',
      `/orders/${providerOrderId}/payments`,
    );
    return res.items;
  }

  verifyWebhook(rawBody: Buffer, signature?: string): boolean {
    if (!this.webhookSecret || !signature) return false;
    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    return safeEqual(expected, signature);
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!this.configured) throw new ServiceUnavailableException('Payments are not configured');
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: 'Basic ' + Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64'),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Razorpay ${method} ${path} failed: ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }
}
