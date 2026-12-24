import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

/** How long a reset link works. */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

/** The same answer whether or not the email has an account (no user lookup by guessing). */
export const FORGOT_MESSAGE =
  'If an account exists for that email, we sent a link to reset the password.';

const INVALID = 'This reset link is invalid or has expired. Ask for a new one.';

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /** Step 1: email a one-time link. Always answers the same way. */
  async requestReset(email: string, now = new Date()) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true },
    });
    if (user) {
      // 32 random bytes: impossible to guess. Only its hash is stored.
      const token = randomBytes(32).toString('base64url');
      await this.prisma.$transaction([
        // A new link replaces any older one that wasn't used.
        this.prisma.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        }),
        this.prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
          },
        }),
      ]);
      const appUrl = (
        this.config.get<string>('APP_URL') ?? 'http://localhost:5173'
      ).replace(/\/+$/, '');
      await this.mail.sendPasswordReset(
        user.email,
        `${appUrl}/reset-password?token=${token}`,
      );
    }
    return { message: FORGOT_MESSAGE };
  }

  /** Step 2: set a new password. The token works once, until it expires. */
  async resetPassword(token: string, password: string, now = new Date()) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
    if (!record || record.usedAt || record.expiresAt <= now) {
      throw new BadRequestException(INVALID);
    }

    const hashed = await bcrypt.hash(password, 10);
    await this.prisma.$transaction(async (tx) => {
      // Claim the token; if two requests race, only one gets count 1.
      const { count } = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (count === 0) throw new BadRequestException(INVALID);

      await tx.user.update({
        where: { id: record.userId },
        // A new token version logs out every device: older tokens fail.
        data: {
          password: hashed,
          passwordChangedAt: now,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.passwordResetToken.deleteMany({
        where: { userId: record.userId, usedAt: null },
      });
    });
    return { message: 'Your password was changed. Log in with the new one.' };
  }
}
