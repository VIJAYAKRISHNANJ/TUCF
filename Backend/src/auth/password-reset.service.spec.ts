import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  FORGOT_MESSAGE,
  hashToken,
  PasswordResetService,
  RESET_TOKEN_TTL_MS,
} from './password-reset.service';

const now = new Date('2026-12-24T12:00:00Z');

function setup() {
  const tx = {
    passwordResetToken: { updateMany: jest.fn(), deleteMany: jest.fn() },
    user: { update: jest.fn() },
  };
  const prisma = {
    user: { findUnique: jest.fn() },
    passwordResetToken: {
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (t: typeof tx) => unknown)(tx)
        : Promise.resolve(arg),
    ),
  };
  const mail = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };
  const config = { get: () => 'https://tucf.example/' };
  const service = new PasswordResetService(
    prisma as unknown as PrismaService,
    mail as unknown as MailService,
    config as unknown as ConfigService,
  );
  return { service, prisma, tx, mail };
}

describe('PasswordResetService', () => {
  it('emails a link and stores only the token hash, valid for 30 minutes', async () => {
    const { service, prisma, mail } = setup();
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.co' });

    await expect(service.requestReset('a@b.co', now)).resolves.toEqual({
      message: FORGOT_MESSAGE,
    });

    const link = (
      mail.sendPasswordReset.mock.calls as unknown[][]
    )[0][1] as string;
    expect(link).toMatch(
      /^https:\/\/tucf\.example\/reset-password\?token=[\w-]{43}$/,
    );
    const token = new URL(link).searchParams.get('token') as string;
    const created = (
      prisma.passwordResetToken.create.mock.calls as unknown[][]
    )[0][0] as {
      data: { tokenHash: string; expiresAt: Date };
    };
    expect(created.data.tokenHash).toBe(hashToken(token));
    expect(created.data.tokenHash).not.toContain(token);
    expect(created.data.expiresAt.getTime() - now.getTime()).toBe(
      RESET_TOKEN_TTL_MS,
    );
  });

  it('answers the same for an unknown email and sends nothing', async () => {
    const { service, prisma, mail } = setup();
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.requestReset('nobody@b.co', now)).resolves.toEqual({
      message: FORGOT_MESSAGE,
    });
    expect(mail.sendPasswordReset).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown', null],
    [
      'used',
      {
        id: 't1',
        userId: 'u1',
        usedAt: now,
        expiresAt: new Date(now.getTime() + 60_000),
      },
    ],
    [
      'expired',
      {
        id: 't1',
        userId: 'u1',
        usedAt: null,
        expiresAt: new Date(now.getTime() - 1),
      },
    ],
  ])('refuses an %s token', async (_label, record) => {
    const { service, prisma, tx } = setup();
    prisma.passwordResetToken.findUnique.mockResolvedValue(record);
    await expect(
      service.resetPassword('x'.repeat(43), 'newpass123', now),
    ).rejects.toThrow(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('sets the new password and bumps the token version', async () => {
    const { service, prisma, tx } = setup();
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      usedAt: null,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    tx.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });

    await service.resetPassword('x'.repeat(43), 'newpass123', now);
    const calls = tx.user.update.mock.calls as unknown[][];
    const { data } = calls[0][0] as {
      data: {
        password: string;
        passwordChangedAt: Date;
        tokenVersion: unknown;
      };
    };
    expect(data.passwordChangedAt).toEqual(now);
    expect(data.tokenVersion).toEqual({ increment: 1 }); // logs out every device
    expect(data.password).toMatch(/^\$2[aby]\$10\$/); // a bcrypt hash, not the text
  });

  it('loses the race cleanly: a token claimed by another request is refused', async () => {
    const { service, prisma, tx } = setup();
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      usedAt: null,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    tx.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.resetPassword('x'.repeat(43), 'newpass123', now),
    ).rejects.toThrow(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
