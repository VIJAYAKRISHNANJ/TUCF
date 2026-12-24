import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from './authenticated-user';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');

    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not set');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: {
    sub: string;
    ver?: number;
  }): Promise<AuthenticatedUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        subscriptionStart: true,
        subscriptionEnd: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      return null;
    }

    // A token from before the last password reset carries an older version.
    // (Tokens issued before Phase 26 have no version: they count as 0.)
    const { tokenVersion, ...profile } = user;
    if ((payload.ver ?? 0) !== tokenVersion) {
      return null;
    }

    return profile;
  }
}
