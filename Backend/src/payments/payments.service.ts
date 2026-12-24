import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';
import { RazorpayClient } from './razorpay.client';
import { checkoutSignature, safeEqual, webhookSignature } from './signatures';

export type PaidPlan = 'STARTER' | 'PRO';

/** How long one purchase lasts. */
export const PLAN_DAYS = 30;

/** Placeholder prices in paise (FRD section 10: prices are not decided yet). */
const DEFAULT_PRICES: Record<PaidPlan, number> = { STARTER: 19900, PRO: 49900 };

type WebhookEvent = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number } };
  };
};

/**
 * Plan purchases with Razorpay (FRD PLAN-04, PLAN-05). The plan changes only
 * in markPaid(), and only after a signature this server can check.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly razorpay: RazorpayClient,
  ) {}

  /** Price of each plan, in paise. */
  prices(): Record<PaidPlan, number> {
    const read = (name: string, fallback: number) => {
      const value = Number(this.config.get(name));
      return Number.isInteger(value) && value > 0 ? value : fallback;
    };
    return {
      STARTER: read('PLAN_PRICE_STARTER_PAISE', DEFAULT_PRICES.STARTER),
      PRO: read('PLAN_PRICE_PRO_PAISE', DEFAULT_PRICES.PRO),
    };
  }

  /** Razorpay keys; refuses live keys unless PAYMENTS_LIVE=true. */
  private keys() {
    const keyId = this.config.get<string>('RAZORPAY_KEY_ID') ?? '';
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET') ?? '';
    if (!keyId || !keySecret) {
      throw new ServiceUnavailableException('Payments are not set up yet');
    }
    if (
      !keyId.startsWith('rzp_test_') &&
      this.config.get('PAYMENTS_LIVE') !== 'true'
    ) {
      // A live key would take real money. Make that a deliberate choice.
      throw new ServiceUnavailableException('Payments are in test mode only');
    }
    return { keyId, keySecret };
  }

  /** Step 1: an order for the plan, which the browser pays in Razorpay Checkout. */
  async createOrder(user: AuthenticatedUser, plan: PaidPlan) {
    const { plan: current, isTrial } = getEffectivePlan(user);
    // A trial counts as STARTER for features, but it hasn't been paid for.
    const paid = isTrial ? 'FREE' : current;
    if (paid === plan) {
      throw new BadRequestException(`You are already on the ${plan} plan`);
    }
    if (paid === 'PRO' && plan === 'STARTER') {
      throw new ForbiddenException(
        'Downgrade is not allowed while Pro is active',
      );
    }

    const keys = this.keys();
    const amount = this.prices()[plan];
    const order = await this.razorpay.createOrder(keys, {
      amount,
      currency: 'INR',
      receipt: `tucf_${randomUUID().slice(0, 18)}`,
      notes: { userId: user.id, plan },
    });

    await this.prisma.payment.create({
      data: { userId: user.id, plan, amount, orderId: order.id },
    });

    // Everything Checkout needs. The key id is public; the secret never leaves.
    return {
      keyId: keys.keyId,
      orderId: order.id,
      amount,
      currency: 'INR',
      plan,
      name: user.name,
      email: user.email,
    };
  }

  /** Step 2a: the browser reports Checkout's success; the signature proves it. */
  async verifyCheckout(
    userId: string,
    orderId: string,
    paymentId: string,
    signature: string,
  ) {
    const { keySecret } = this.keys();
    if (
      !safeEqual(checkoutSignature(keySecret, orderId, paymentId), signature)
    ) {
      throw new BadRequestException('Payment signature is not valid');
    }
    const payment = await this.prisma.payment.findUnique({
      where: { orderId },
      select: { userId: true },
    });
    if (!payment || payment.userId !== userId) {
      throw new NotFoundException('No such order');
    }
    return this.markPaid(orderId, paymentId);
  }

  /**
   * Step 2b: Razorpay calls the webhook. This is the path that also works when
   * the browser closes before step 2a. Only `payment.captured` upgrades.
   */
  async handleWebhook(
    rawBody: Buffer | undefined,
    signature: string | undefined,
  ) {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret)
      throw new ServiceUnavailableException('Payments are not set up yet');
    if (!rawBody || !safeEqual(webhookSignature(secret, rawBody), signature)) {
      throw new UnauthorizedException('Webhook signature is not valid');
    }

    let event: WebhookEvent;
    try {
      event = JSON.parse(rawBody.toString('utf8')) as WebhookEvent;
    } catch {
      throw new BadRequestException('Webhook body is not JSON');
    }
    const entity = event.payload?.payment?.entity;
    if (event.event !== 'payment.captured' || !entity?.order_id || !entity.id) {
      return { received: true, changed: false }; // other events: nothing to do
    }
    const result = await this.markPaid(
      entity.order_id,
      entity.id,
      entity.amount,
    );
    return { received: true, changed: result.changed };
  }

  /**
   * Marks an order paid and upgrades the plan, at most once per order.
   * The `status: CREATED` condition is the idempotency check: a repeated
   * webhook, or the webhook and the browser both reporting the same
   * payment, finds the row already PAID, updates 0 rows and changes nothing.
   */
  async markPaid(orderId: string, paymentId: string, amountPaid?: number) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { orderId } });
      if (!payment) {
        // An order this app didn't create (or from another environment).
        this.logger.warn(`Payment for unknown order ${orderId} ignored`);
        return { changed: false, plan: null };
      }
      if (amountPaid !== undefined && amountPaid !== payment.amount) {
        this.logger.warn(`Amount mismatch on order ${orderId}: not upgraded`);
        return { changed: false, plan: null };
      }

      const now = new Date();
      const { count } = await tx.payment.updateMany({
        where: { orderId, status: 'CREATED' },
        data: { status: 'PAID', paymentId, paidAt: now },
      });
      if (count === 0) return { changed: false, plan: payment.plan };

      const end = new Date(now.getTime() + PLAN_DAYS * 24 * 60 * 60 * 1000);
      await tx.user.update({
        where: { id: payment.userId },
        data: {
          role: payment.plan,
          subscriptionStart: now,
          subscriptionEnd: end,
        },
      });
      return { changed: true, plan: payment.plan };
    });
  }
}
