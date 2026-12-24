import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { PaymentsService } from './payments.service';
import { RazorpayClient } from './razorpay.client';
import { checkoutSignature, webhookSignature } from './signatures';

const ENV: Record<string, string> = {
  RAZORPAY_KEY_ID: 'rzp_test_abc',
  RAZORPAY_KEY_SECRET: 'key-secret',
  RAZORPAY_WEBHOOK_SECRET: 'hook-secret',
};
const future = new Date(Date.now() + 10 * 86_400_000);
const user = (role: Role, end: Date | null = future): AuthenticatedUser => ({
  id: 'u1',
  name: 'Asha',
  email: 'asha@test.local',
  role,
  subscriptionStart: null,
  subscriptionEnd: end,
});

function setup(env: Record<string, string> = ENV) {
  const tx = {
    payment: { findUnique: jest.fn(), updateMany: jest.fn() },
    user: { update: jest.fn() },
  };
  const prisma = {
    payment: { create: jest.fn(), findUnique: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const razorpay = {
    createOrder: jest.fn().mockResolvedValue({ id: 'order_1', amount: 19900 }),
  };
  const config = { get: (key: string) => env[key] };
  const service = new PaymentsService(
    prisma as unknown as PrismaService,
    config as unknown as ConfigService,
    razorpay as unknown as RazorpayClient,
  );
  return { service, prisma, tx, razorpay };
}

describe('PaymentsService', () => {
  describe('createOrder', () => {
    it('creates an order at the plan price and records it as CREATED', async () => {
      const { service, prisma, razorpay } = setup();
      const res = await service.createOrder(user(Role.FREE, null), 'STARTER');
      expect(razorpay.createOrder).toHaveBeenCalledWith(
        { keyId: 'rzp_test_abc', keySecret: 'key-secret' },
        expect.objectContaining({ amount: 19900, currency: 'INR' }),
      );
      expect(prisma.payment.create).toHaveBeenCalledWith({
        data: {
          userId: 'u1',
          plan: 'STARTER',
          amount: 19900,
          orderId: 'order_1',
        },
      });
      expect(res).toMatchObject({ keyId: 'rzp_test_abc', orderId: 'order_1' });
      expect(JSON.stringify(res)).not.toContain('key-secret');
    });

    it('lets a trial user buy Starter (the trial was not paid for)', async () => {
      const { service } = setup();
      await expect(
        service.createOrder(user(Role.FREE, future), 'STARTER'),
      ).resolves.toBeDefined();
    });

    it('refuses the plan you already have and a downgrade from Pro', async () => {
      const { service } = setup();
      await expect(
        service.createOrder(user(Role.STARTER), 'STARTER'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.createOrder(user(Role.PRO), 'STARTER'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('is 503 without keys, and refuses live keys unless PAYMENTS_LIVE=true', async () => {
      await expect(
        setup({}).service.createOrder(user(Role.FREE, null), 'PRO'),
      ).rejects.toThrow(ServiceUnavailableException);
      const live = { ...ENV, RAZORPAY_KEY_ID: 'rzp_live_abc' };
      await expect(
        setup(live).service.createOrder(user(Role.FREE, null), 'PRO'),
      ).rejects.toThrow('Payments are in test mode only');
      await expect(
        setup({ ...live, PAYMENTS_LIVE: 'true' }).service.createOrder(
          user(Role.FREE, null),
          'PRO',
        ),
      ).resolves.toBeDefined();
    });

    it('reads prices from the environment', () => {
      const { service } = setup({ ...ENV, PLAN_PRICE_PRO_PAISE: '99900' });
      expect(service.prices()).toEqual({ STARTER: 19900, PRO: 99900 });
    });
  });

  describe('markPaid (idempotent)', () => {
    it('upgrades the plan for 30 days the first time', async () => {
      const { service, tx } = setup();
      tx.payment.findUnique.mockResolvedValue({
        userId: 'u1',
        plan: 'PRO',
        amount: 49900,
      });
      tx.payment.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.markPaid('order_1', 'pay_1', 49900),
      ).resolves.toEqual({
        changed: true,
        plan: 'PRO',
      });
      expect(tx.payment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { orderId: 'order_1', status: 'CREATED' },
        }),
      );
      const calls = tx.user.update.mock.calls as unknown[][];
      const { data } = calls[0][0] as {
        data: { role: string; subscriptionStart: Date; subscriptionEnd: Date };
      };
      expect(data.role).toBe('PRO');
      const days =
        (data.subscriptionEnd.getTime() - data.subscriptionStart.getTime()) /
        86_400_000;
      expect(days).toBe(30);
    });

    it('changes nothing when the order is already PAID (a replay)', async () => {
      const { service, tx } = setup();
      tx.payment.findUnique.mockResolvedValue({
        userId: 'u1',
        plan: 'PRO',
        amount: 49900,
      });
      tx.payment.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.markPaid('order_1', 'pay_1')).resolves.toMatchObject(
        {
          changed: false,
        },
      );
      expect(tx.user.update).not.toHaveBeenCalled();
    });

    it('does not upgrade when the amount paid is not the price', async () => {
      const { service, tx } = setup();
      tx.payment.findUnique.mockResolvedValue({
        userId: 'u1',
        plan: 'PRO',
        amount: 49900,
      });
      await service.markPaid('order_1', 'pay_1', 100);
      expect(tx.payment.updateMany).not.toHaveBeenCalled();
      expect(tx.user.update).not.toHaveBeenCalled();
    });
  });

  describe('verifyCheckout', () => {
    it('rejects a signature made without the key secret (400)', async () => {
      const { service } = setup();
      const forged = checkoutSignature('guess', 'order_1', 'pay_1');
      await expect(
        service.verifyCheckout('u1', 'order_1', 'pay_1', forged),
      ).rejects.toThrow('Payment signature is not valid');
    });

    it('refuses another user’s order (404)', async () => {
      const { service, prisma } = setup();
      prisma.payment.findUnique.mockResolvedValue({ userId: 'someone-else' });
      const sig = checkoutSignature('key-secret', 'order_1', 'pay_1');
      await expect(
        service.verifyCheckout('u1', 'order_1', 'pay_1', sig),
      ).rejects.toThrow('No such order');
    });
  });

  describe('handleWebhook', () => {
    const body = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: { id: 'pay_1', order_id: 'order_1', amount: 19900 },
          },
        },
      }),
    );

    it('rejects a missing or tampered signature (401) before reading the body', async () => {
      const { service, tx } = setup();
      await expect(service.handleWebhook(body, undefined)).rejects.toThrow(
        UnauthorizedException,
      );
      const tampered = Buffer.from(body.toString().replace('19900', '1'));
      await expect(
        service.handleWebhook(tampered, webhookSignature('hook-secret', body)),
      ).rejects.toThrow(UnauthorizedException);
      expect(tx.payment.findUnique).not.toHaveBeenCalled();
    });

    it('ignores events other than payment.captured', async () => {
      const { service, tx } = setup();
      const other = Buffer.from('{"event":"payment.failed","payload":{}}');
      await expect(
        service.handleWebhook(other, webhookSignature('hook-secret', other)),
      ).resolves.toEqual({ received: true, changed: false });
      expect(tx.payment.findUnique).not.toHaveBeenCalled();
    });

    it('marks the order paid for a valid payment.captured', async () => {
      const { service, tx } = setup();
      tx.payment.findUnique.mockResolvedValue({
        userId: 'u1',
        plan: 'STARTER',
        amount: 19900,
      });
      tx.payment.updateMany.mockResolvedValue({ count: 1 });
      await expect(
        service.handleWebhook(body, webhookSignature('hook-secret', body)),
      ).resolves.toEqual({ received: true, changed: true });
    });
  });
});
