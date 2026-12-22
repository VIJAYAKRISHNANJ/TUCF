import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * The one place PrismaService is provided.
 *
 * @Global() makes PrismaService injectable in every module without importing
 * PrismaModule again, and Nest creates a single instance (a singleton), so the
 * whole app shares one database connection pool.
 *
 * Do NOT add PrismaService to any other module's `providers` list: that would
 * create a second instance with its own pool.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
