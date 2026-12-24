import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { randomBytes } from 'node:crypto';

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
};

/**
 * The one call this app makes to Razorpay: create an order.
 * Its own class so tests can swap in a fake (no network in tests).
 * Docs: https://razorpay.com/docs/api/orders/create/
 */
@Injectable()
export class RazorpayClient {
  private readonly logger = new Logger(RazorpayClient.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * RAZORPAY_FAKE_ORDERS=true makes up order ids without calling Razorpay, for
   * the browser end-to-end tests (Phase 30). Refused in production, where it
   * would let anyone "pay" with a signature from the test secret.
   */
  private fakeOrders() {
    if (this.config.get('RAZORPAY_FAKE_ORDERS') !== 'true') return false;
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RAZORPAY_FAKE_ORDERS is not allowed in production');
    }
    return true;
  }

  async createOrder(
    keys: { keyId: string; keySecret: string },
    order: {
      amount: number;
      currency: string;
      receipt: string;
      notes: Record<string, string>;
    },
  ): Promise<RazorpayOrder> {
    if (this.fakeOrders()) {
      return {
        id: `order_fake${randomBytes(6).toString('hex')}`,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
        status: 'created',
      };
    }
    try {
      const res = await axios.post<RazorpayOrder>(
        'https://api.razorpay.com/v1/orders',
        order,
        {
          auth: { username: keys.keyId, password: keys.keySecret },
          timeout: 10_000,
        },
      );
      return res.data;
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      // Never log the keys or the whole error (its config holds the auth).
      this.logger.error(`Razorpay order failed (status ${status ?? 'none'})`);
      throw new BadGatewayException(
        'The payment provider is not answering. Try again.',
      );
    }
  }
}
