import {
  Controller,
  Get,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';

/** The database must answer within this time to count as up. */
export const DB_TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check() {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), DB_TIMEOUT_MS);
    });
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
    } catch {
      // 503 tells a load balancer or uptime monitor to stop sending traffic here.
      throw new ServiceUnavailableException('Database is not reachable');
    } finally {
      clearTimeout(timer);
    }
    return {
      status: 'ok',
      checks: { database: 'up' },
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}

/** GET /health: for Docker, load balancers and uptime monitors. No login. */
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @SkipThrottle() // monitors call it often; it must never answer 429
  @Get()
  check() {
    return this.health.check();
  }
}
