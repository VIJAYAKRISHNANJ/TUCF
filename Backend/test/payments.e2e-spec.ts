import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import { RazorpayClient } from './../src/payments/razorpay.client';
import {
  checkoutSignature,
  webhookSignature,
} from './../src/payments/signatures';

type LoginBody = { access_token: string; user: { id: string } };
type OrderBody = {
  keyId: string;
  orderId: string;
  amount: number;
  plan: string;
};
type StatusBody = {
  role: string;
  plan: string;
  isTrial: boolean;
  subscriptionEnd: string;
};

// Test-mode keys for this test only; Razorpay itself is replaced by a fake.
const KEY_SECRET = 'test-key-secret';
const WEBHOOK_SECRET = 'test-webhook-secret';

/** Stands in for Razorpay's Orders API: no network. */
class FakeRazorpay {
  count = 0;
  createOrder(_keys: unknown, order: { amount: number; currency: string }) {
    this.count += 1;
    return Promise.resolve({
      id: `order_fake${Date.now()}${this.count}`,
      amount: order.amount,
      currency: order.currency,
      receipt: 'r',
      status: 'created',
    });
  }
}

// Phase 25: plans change only after a signature-verified payment.
describe('Payments (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  let asha = { token: '', id: '' };
  let bob = { token: '', id: '' };
  let starterOrder: OrderBody;

  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_e2e';
    process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RazorpayClient)
      .useValue(new FakeRazorpay())
      .compile();
    // rawBody: the same option main.ts uses, so the webhook sees exact bytes.
    app = moduleRef.createNestApplication({ rawBody: true });
    await app.init();
    prisma = app.get(PrismaService);
    asha = await login('asha');
    bob = await login('bob');
  });

  afterAll(async () => {
    await app.close();
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  const http = () => request(app.getHttpServer());
  const as = (who: { token: string }) => ({
    Authorization: `Bearer ${who.token}`,
  });

  async function login(name: string) {
    const email = `pay-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  const status = async (who: { token: string }) =>
    (await http().get('/subscription/status').set(as(who)).expect(200))
      .body as StatusBody;

  /** A webhook exactly as Razorpay would send it, signed (or not). */
  function webhook(orderId: string, amount: number, secret = WEBHOOK_SECRET) {
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: { id: `pay_${orderId.slice(6)}`, order_id: orderId, amount },
        },
      },
    });
    return http()
      .post('/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', webhookSignature(secret, Buffer.from(body)))
      .send(body);
  }

  it('the old free upgrade endpoints are gone (404)', async () => {
    for (const path of [
      '/subscription/upgrade',
      '/subscription/upgrade/starter',
      '/subscription/upgrade/pro',
    ]) {
      await http().post(path).set(as(asha)).send({ plan: 'PRO' }).expect(404);
    }
    expect((await status(asha)).role).toBe('FREE');
  });

  it('shows prices without a login', async () => {
    const res = await http().get('/payments/prices').expect(200);
    expect(res.body).toEqual({ currency: 'INR', STARTER: 19900, PRO: 49900 });
  });

  it('creates an order (and nothing is upgraded yet)', async () => {
    const res = await http()
      .post('/payments/order')
      .set(as(asha))
      .send({ plan: 'starter' })
      .expect(201);
    starterOrder = res.body as OrderBody;
    expect(starterOrder).toMatchObject({
      keyId: 'rzp_test_e2e',
      amount: 19900,
      plan: 'STARTER',
    });
    expect(JSON.stringify(res.body)).not.toContain(KEY_SECRET);
    const row = await prisma.payment.findUniqueOrThrow({
      where: { orderId: starterOrder.orderId },
    });
    expect(row.status).toBe('CREATED');
    expect((await status(asha)).role).toBe('FREE');
  });

  it('rejects a webhook with a tampered signature (401) and changes nothing', async () => {
    await webhook(starterOrder.orderId, 19900, 'not-the-secret').expect(401);
    await http()
      .post('/payments/webhook')
      .set('Content-Type', 'application/json')
      .send({ event: 'payment.captured' })
      .expect(401); // no signature at all
    expect((await status(asha)).role).toBe('FREE');
  });

  it('a verified test-mode payment (webhook) upgrades the plan', async () => {
    const res = await webhook(starterOrder.orderId, 19900).expect(200);
    expect(res.body).toEqual({ received: true, changed: true });
    const after = await status(asha);
    expect(after).toMatchObject({
      role: 'STARTER',
      plan: 'STARTER',
      isTrial: false,
    });
    const days =
      (new Date(after.subscriptionEnd).getTime() - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(30);
  });

  it('replaying the same webhook changes nothing', async () => {
    const before = await status(asha);
    const res = await webhook(starterOrder.orderId, 19900).expect(200);
    expect(res.body).toEqual({ received: true, changed: false });
    expect((await status(asha)).subscriptionEnd).toBe(before.subscriptionEnd);
    expect(
      await prisma.payment.count({
        where: { userId: asha.id, status: 'PAID' },
      }),
    ).toBe(1);
  });

  it('upgrades to Pro through Checkout verify, once', async () => {
    const order = (
      await http()
        .post('/payments/order')
        .set(as(asha))
        .send({ plan: 'PRO' })
        .expect(201)
    ).body as OrderBody;
    const paymentId = `pay_${order.orderId.slice(6)}`;
    const good = {
      razorpay_order_id: order.orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: checkoutSignature(
        KEY_SECRET,
        order.orderId,
        paymentId,
      ),
    };

    // Forged in the browser without the secret: refused.
    await http()
      .post('/payments/verify')
      .set(as(asha))
      .send({
        ...good,
        razorpay_signature: checkoutSignature(
          'guess',
          order.orderId,
          paymentId,
        ),
      })
      .expect(400);
    // Someone else's order: refused, even with a valid signature.
    await http().post('/payments/verify').set(as(bob)).send(good).expect(404);

    const res = await http()
      .post('/payments/verify')
      .set(as(asha))
      .send(good)
      .expect(200);
    expect(res.body).toEqual({ changed: true, plan: 'PRO' });
    expect((await status(asha)).plan).toBe('PRO');

    // The webhook for the same payment arrives afterwards: no second upgrade.
    const hook = await webhook(order.orderId, 49900).expect(200);
    expect(hook.body).toEqual({ received: true, changed: false });
  });

  it('does not upgrade when the amount paid is not the price', async () => {
    const order = (
      await http()
        .post('/payments/order')
        .set(as(bob))
        .send({ plan: 'PRO' })
        .expect(201)
    ).body as OrderBody;
    const res = await webhook(order.orderId, 100).expect(200);
    expect(res.body).toEqual({ received: true, changed: false });
    expect((await status(bob)).role).toBe('FREE');
  });

  it('refuses the same plan again and a downgrade from Pro', async () => {
    await http()
      .post('/payments/order')
      .set(as(asha))
      .send({ plan: 'PRO' })
      .expect(400);
    await http()
      .post('/payments/order')
      .set(as(asha))
      .send({ plan: 'STARTER' })
      .expect(403);
  });

  it('needs a login to order or verify (401)', async () => {
    await http().post('/payments/order').send({ plan: 'PRO' }).expect(401);
    await http().post('/payments/verify').send({}).expect(401);
  });
});
