import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { getEffectivePlan } from '../common/plans';

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeRole(role: Role | null | undefined): Role {
    return role ?? Role.FREE;
  }

  private isExpired(subscriptionEnd: Date | null) {
    if (!subscriptionEnd || Number.isNaN(subscriptionEnd.getTime())) {
      return false;
    }
    return subscriptionEnd <= new Date();
  }

  async getSubscriptionStatus(userId: string) {
    if (!userId) {
      throw new BadRequestException('User id is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        subscriptionStart: true,
        subscriptionEnd: true,
      },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const currentRole = this.normalizeRole(user.role);
    const { plan, isTrial, isActive } = getEffectivePlan({
      role: currentRole,
      subscriptionEnd: user.subscriptionEnd,
    });

    if (this.isExpired(user.subscriptionEnd) && currentRole !== Role.FREE) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { role: Role.FREE },
      });
    }

    return {
      // role = what is stored; plan = what the user can use now (trial = STARTER)
      role: isActive ? currentRole : Role.FREE,
      plan,
      isTrial,
      subscriptionStart: user.subscriptionStart,
      isActive,
      subscriptionEnd: user.subscriptionEnd,
    };
  }
}
