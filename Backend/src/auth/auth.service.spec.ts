import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';

// Unit tests: Prisma and JwtService are fakes, so no database or real token is involved.
describe('AuthService', () => {
  let service: AuthService;
  const prisma = {
    user: { findUnique: jest.fn(), create: jest.fn() },
  };
  const jwt = { sign: jest.fn().mockReturnValue('signed-token') };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('rejects a blank name', async () => {
      await expect(
        service.register('  ', 'a@b.co', 'longenough'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects an email that is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing' });
      await expect(
        service.register('Asha', 'a@b.co', 'longenough'),
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('stores a bcrypt hash (never the password) and a 2-day trial', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'new-id' });

      const result = await service.register(' Asha ', 'a@b.co', 'longenough');

      expect(result).toEqual({ message: 'User registered', userId: 'new-id' });
      const firstCall = prisma.user.create.mock.calls[0] as unknown[];
      const { data } = firstCall[0] as {
        data: {
          name: string;
          password: string;
          role: string;
          subscriptionStart: Date;
          subscriptionEnd: Date;
        };
      };
      expect(data.name).toBe('Asha');
      expect(data.role).toBe('FREE');
      expect(data.password).not.toBe('longenough');
      expect(await bcrypt.compare('longenough', data.password)).toBe(true);
      const trialDays =
        (data.subscriptionEnd.getTime() - data.subscriptionStart.getTime()) /
        86_400_000;
      expect(trialDays).toBe(2);
    });
  });

  describe('login', () => {
    const storedUser = async () => ({
      id: 'u1',
      name: 'Asha',
      email: 'a@b.co',
      role: 'FREE',
      password: await bcrypt.hash('longenough', 4),
      tokenVersion: 2,
    });

    it('rejects an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.login('x@y.co', 'whatever')).rejects.toThrow(
        new UnauthorizedException('Invalid credentials'),
      );
    });

    it('rejects a wrong password with the SAME message as an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(await storedUser());
      await expect(service.login('a@b.co', 'wrong-password')).rejects.toThrow(
        new UnauthorizedException('Invalid credentials'),
      );
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('returns a token and the user without the password', async () => {
      prisma.user.findUnique.mockResolvedValue(await storedUser());

      const result = await service.login('a@b.co', 'longenough');

      expect(result.access_token).toBe('signed-token');
      expect(result.user).toEqual({
        id: 'u1',
        name: 'Asha',
        email: 'a@b.co',
        role: 'FREE',
      });
      expect(result.user).not.toHaveProperty('password');
      // Only the id goes in the token (Phase 26): it is readable by its holder.
      expect(jwt.sign).toHaveBeenCalledWith({ sub: 'u1', ver: 2 });
    });
  });
});
