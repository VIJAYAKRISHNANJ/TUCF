import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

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

  async createOrder(
    keys: { keyId: string; keySecret: string },
    order: {
      amount: number;
      currency: string;
      receipt: string;
      notes: Record<string, string>;
    },
  ): Promise<RazorpayOrder> {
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
