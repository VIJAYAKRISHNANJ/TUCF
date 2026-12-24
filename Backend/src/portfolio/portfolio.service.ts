import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { getEffectivePlan } from '../common/plans';
import type { SavePortfolioDto } from './dto/portfolio.dto';

/** What the owner sees in the editor. */
const OWNER_FIELDS = {
  slug: true,
  displayName: true,
  headline: true,
  bio: true,
  projects: true,
  links: true,
  views: true,
  updatedAt: true,
} satisfies Prisma.PortfolioSelect;

/** What anyone sees at /p/:slug: no ids, no owner email. */
const PUBLIC_FIELDS = {
  slug: true,
  displayName: true,
  headline: true,
  bio: true,
  projects: true,
  links: true,
} satisfies Prisma.PortfolioSelect;

const NOT_FOUND = 'No portfolio at this address';

function isUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class PortfolioService {
  constructor(private readonly prisma: PrismaService) {}

  async getMine(userId: string) {
    const portfolio = await this.prisma.portfolio.findUnique({
      where: { userId },
      select: OWNER_FIELDS,
    });
    if (!portfolio) throw new NotFoundException('You have no portfolio yet');
    return portfolio;
  }

  /** Creates the user's portfolio, or replaces it. A taken slug is a 409. */
  async save(userId: string, dto: SavePortfolioDto) {
    const data = {
      slug: dto.slug,
      displayName: dto.displayName,
      headline: dto.headline ?? '',
      bio: dto.bio ?? '',
      projects: (dto.projects ?? []) as unknown as Prisma.InputJsonArray,
      links: (dto.links ?? []) as unknown as Prisma.InputJsonArray,
    };
    try {
      return await this.prisma.portfolio.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
        select: OWNER_FIELDS,
      });
    } catch (error) {
      // The unique index decides, so two people saving the same slug at the
      // same moment can't both win (a "check first" query could race).
      if (isUniqueViolation(error)) {
        throw new ConflictException('That address is already taken');
      }
      throw error;
    }
  }

  async remove(userId: string) {
    const { count } = await this.prisma.portfolio.deleteMany({
      where: { userId },
    });
    if (count === 0) throw new NotFoundException('You have no portfolio yet');
  }

  /**
   * The public page. Counts a view, and hides the page while the owner is on
   * Free (it is a paid feature; the data stays and comes back on upgrade).
   */
  async viewPublic(slug: string, now = new Date()) {
    const found = await this.prisma.portfolio.findUnique({
      where: { slug: slug.toLowerCase() },
      select: {
        id: true,
        user: { select: { role: true, subscriptionEnd: true } },
      },
    });
    if (!found || getEffectivePlan(found.user, now).plan === 'FREE') {
      throw new NotFoundException(NOT_FOUND);
    }
    // increment runs in the database (views = views + 1), so two visits at
    // once both count; read-then-write in JS could lose one.
    return this.prisma.portfolio.update({
      where: { id: found.id },
      data: { views: { increment: 1 } },
      select: PUBLIC_FIELDS,
    });
  }
}
