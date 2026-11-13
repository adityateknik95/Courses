import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { CreateOrderDto } from './payments.dto';
import { PaymentsService } from './payments.service';
import { RazorpayClient } from './razorpay.client';

@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly razorpay: RazorpayClient,
  ) {}

  @Post('orders')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.payments.createOrder(user, dto);
  }

  /** The checkout page polls this after Razorpay closes, until status is PAID. */
  @Get('orders/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.payments.getOrder(user, id);
  }

  /** Enrollment is only ever created from here (or the reconcile job), never from the client. */
  @Public()
  @SkipThrottle()
  @Post('webhooks/razorpay')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    if (!req.rawBody || !this.razorpay.verifyWebhook(req.rawBody, signature)) {
      throw new BadRequestException('Invalid signature');
    }
    await this.payments.handleWebhook(JSON.parse(req.rawBody.toString('utf8')));
    return { ok: true };
  }
}
