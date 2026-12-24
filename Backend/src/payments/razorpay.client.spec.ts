import { ConfigService } from '@nestjs/config';
import { RazorpayClient } from './razorpay.client';

const KEYS = { keyId: 'rzp_test_x', keySecret: 'secret' };
const ORDER = { amount: 19900, currency: 'INR', receipt: 'r1', notes: {} };

describe('RazorpayClient fake orders (browser e2e only)', () => {
  const client = (fake: string | undefined) =>
    new RazorpayClient({ get: () => fake } as unknown as ConfigService);
  const env = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = env;
  });

  it('makes up an order without calling Razorpay when RAZORPAY_FAKE_ORDERS=true', async () => {
    const order = await client('true').createOrder(KEYS, ORDER);
    expect(order).toMatchObject({
      amount: 19900,
      currency: 'INR',
      status: 'created',
    });
    expect(order.id).toMatch(/^order_fake[0-9a-f]{12}$/);
  });

  it('is refused in production', async () => {
    process.env.NODE_ENV = 'production';
    await expect(client('true').createOrder(KEYS, ORDER)).rejects.toThrow(
      'RAZORPAY_FAKE_ORDERS is not allowed in production',
    );
  });
});
