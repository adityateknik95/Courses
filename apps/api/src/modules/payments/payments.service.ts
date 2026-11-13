import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CourseStatus, EnrollmentSource, OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { AuthUser } from '../../common/decorators';
import { isUniqueViolation, PrismaService } from '../../infra/prisma.service';
import { EmailJob, QUEUES } from '../../infra/queues';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { CreateOrderDto } from './payments.dto';
import { RazorpayClient, RazorpayPayment } from './razorpay.client';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayClient,
    private readonly enrollment: EnrollmentService,
    @InjectQueue(QUEUES.email) private readonly emailQueue: Queue<EmailJob>,
  ) {}

  async createOrder(user: AuthUser, dto: CreateOrderDto) {
    const courseIds = [...new Set(dto.courseIds)];
    const courses = await this.prisma.course.findMany({
      where: { id: { in: courseIds }, status: CourseStatus.PUBLISHED },
    });
    if (courses.length !== courseIds.length) throw new NotFoundException('Course not found');
    if (courses.some((c) => c.pricePaise === 0)) {
      throw new BadRequestException('Free courses use POST /courses/:id/enroll');
    }
    const owned = await this.prisma.enrollment.count({
      where: { userId: user.id, courseId: { in: courseIds } },
    });
    if (owned) throw new ConflictException('Already enrolled in one of these courses');

    const coupon = dto.couponCode
      ? await this.prisma.coupon.findUnique({ where: { code: dto.couponCode.toUpperCase() } })
      : null;
    if (dto.couponCode) {
      const valid =
        coupon &&
        (!coupon.expiresAt || coupon.expiresAt > new Date()) &&
        (coupon.maxUses == null || coupon.usedCount < coupon.maxUses);
      if (!valid) throw new BadRequestException('Invalid or expired coupon');
    }

    const prices = applyCoupon(
      courses.map((c) => c.pricePaise),
      coupon?.percentOff ?? null,
      coupon?.amountOffPaise ?? null,
    );
    const totalPaise = prices.reduce((a, b) => a + b, 0);
    if (totalPaise < 100) throw new BadRequestException('Order total must be at least ₹1');

    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        totalPaise,
        couponId: coupon?.id,
        items: {
          create: courses.map((c, i) => ({ courseId: c.id, pricePaise: prices[i] })),
        },
      },
    });
    const rzp = await this.razorpay.createOrder(totalPaise, order.currency, order.id);
    await this.prisma.order.update({ where: { id: order.id }, data: { providerOrderId: rzp.id } });

    // The client opens Razorpay Checkout with these values.
    return {
      orderId: order.id,
      razorpayOrderId: rzp.id,
      amountPaise: totalPaise,
      currency: order.currency,
      keyId: this.razorpay.keyId,
    };
  }

  async getOrder(user: AuthUser, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      include: { items: { include: { course: { select: { slug: true, title: true } } } } },
    });
    if (!order) throw new NotFoundException();
    return order;
  }

  async handleWebhook(event: { event: string; payload: { payment?: { entity: RazorpayPayment } } }) {
    const payment = event.payload.payment?.entity;
    if (!payment) return;
    if (event.event === 'payment.captured') {
      await this.fulfill(payment, event);
    } else if (event.event === 'payment.failed') {
      await this.prisma.order.updateMany({
        where: { providerOrderId: payment.order_id, status: OrderStatus.PENDING },
        data: { status: OrderStatus.FAILED },
      });
    }
  }

  /**
   * Idempotent: the unique providerPaymentId makes a duplicate webhook (or the reconcile job
   * racing the webhook) fail the insert, and we treat that as "already done".
   */
  async fulfill(payment: RazorpayPayment, raw: unknown) {
    const order = await this.prisma.order.findUnique({
      where: { providerOrderId: payment.order_id },
      include: {
        items: { include: { course: { include: { instructor: { include: { instructorProfile: true } } } } } },
        user: true,
      },
    });
    if (!order) {
      this.logger.warn(`Payment ${payment.id} for unknown order ${payment.order_id}`);
      return;
    }
    if (payment.amount !== order.totalPaise) {
      this.logger.error(`Amount mismatch on order ${order.id}: ${payment.amount} != ${order.totalPaise}`);
      return;
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.payment.create({
          data: {
            orderId: order.id,
            providerPaymentId: payment.id,
            status: PaymentStatus.CAPTURED,
            amountPaise: payment.amount,
            rawWebhook: raw as Prisma.InputJsonValue,
          },
        });
        await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.PAID } });
        await tx.enrollment.createMany({
          data: order.items.map((i) => ({
            userId: order.userId,
            courseId: i.courseId,
            source: EnrollmentSource.PURCHASE,
            orderId: order.id,
          })),
          skipDuplicates: true,
        });
        await tx.instructorEarning.createMany({
          data: order.items.map((i) => ({
            instructorId: i.course.instructorId,
            orderItemId: i.id,
            amountPaise: Math.floor(
              (i.pricePaise * (i.course.instructor.instructorProfile?.revenueShareBps ?? 7000)) / 10_000,
            ),
          })),
          skipDuplicates: true,
        });
        if (order.couponId) {
          await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { increment: 1 } } });
        }
        await tx.notification.create({
          data: {
            userId: order.userId,
            type: 'PURCHASE_COMPLETED',
            payload: { orderId: order.id, courses: order.items.map((i) => i.course.title) },
          },
        });
      });
    } catch (e) {
      if (isUniqueViolation(e)) return; // already processed
      throw e;
    }

    await Promise.all(order.items.map((i) => this.enrollment.invalidateAccess(order.userId, i.courseId)));
    await this.emailQueue.add('purchase-receipt', {
      to: order.user.email,
      subject: 'Your purchase is confirmed',
      html: `<p>Hi ${order.user.name},</p><p>You're enrolled in: ${order.items
        .map((i) => i.course.title)
        .join(', ')}.</p>`,
    });
  }

  /** Catches webhooks that never arrived. Run by the worker every few minutes. */
  async reconcilePending() {
    const now = Date.now();
    const pending = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.PENDING,
        providerOrderId: { not: null },
        createdAt: { lt: new Date(now - 10 * 60_000), gt: new Date(now - 48 * 3_600_000) },
      },
      take: 100,
    });
    for (const order of pending) {
      const payments = await this.razorpay.orderPayments(order.providerOrderId!);
      const captured = payments.find((p) => p.status === 'captured');
      if (captured) await this.fulfill(captured, { source: 'reconcile', payment: captured });
    }
    await this.prisma.order.updateMany({
      where: { status: OrderStatus.PENDING, createdAt: { lt: new Date(now - 48 * 3_600_000) } },
      data: { status: OrderStatus.FAILED },
    });
  }
}

/** Applies a coupon across items, keeping integer paise and putting rounding on the last item. */
export function applyCoupon(prices: number[], percentOff: number | null, amountOffPaise: number | null) {
  const subtotal = prices.reduce((a, b) => a + b, 0);
  let discount = 0;
  if (percentOff) discount = Math.floor((subtotal * percentOff) / 100);
  else if (amountOffPaise) discount = Math.min(amountOffPaise, subtotal);
  if (!discount) return prices;

  const out = prices.map((p) => p - Math.floor((discount * p) / subtotal));
  const applied = prices.reduce((a, p, i) => a + (p - out[i]), 0);
  out[out.length - 1] -= discount - applied;
  return out;
}
