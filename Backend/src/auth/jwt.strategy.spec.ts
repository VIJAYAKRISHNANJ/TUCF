import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy.validate', () => {
  const findUnique = jest.fn();
  const strategy = new JwtStrategy(
    { get: () => 'x'.repeat(40) } as unknown as ConfigService,
    { user: { findUnique } } as unknown as PrismaService,
  );
  const user = {
    id: 'u1',
    name: 'Asha',
    email: 'a@b.co',
    role: 'FREE',
    subscriptionStart: null,
    subscriptionEnd: null,
  };

  it('returns the profile, without the token version', async () => {
    findUnique.mockResolvedValue({ ...user, tokenVersion: 2 });
    await expect(strategy.validate({ sub: 'u1', ver: 2 })).resolves.toEqual(
      user,
    );
  });

  it('refuses a token from before the last password reset (older version)', async () => {
    findUnique.mockResolvedValue({ ...user, tokenVersion: 3 });
    await expect(strategy.validate({ sub: 'u1', ver: 2 })).resolves.toBeNull();
  });

  it('treats a token without a version (before Phase 26) as version 0', async () => {
    findUnique.mockResolvedValue({ ...user, tokenVersion: 0 });
    await expect(strategy.validate({ sub: 'u1' })).resolves.toEqual(user);
    findUnique.mockResolvedValue({ ...user, tokenVersion: 1 });
    await expect(strategy.validate({ sub: 'u1' })).resolves.toBeNull();
  });

  it('refuses a deleted user', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      strategy.validate({ sub: 'gone', ver: 0 }),
    ).resolves.toBeNull();
  });
});
