import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';
import {
  CreateResumeDto,
  EducationDto,
  ExperienceDto,
  ProjectDto,
  ResumeSectionsDto,
  UpdateResumeDto,
} from './dto/resume.dto';

/**
 * How many resumes each plan may keep (FRD section 4, still a proposal:
 * see FRD section 10). null = no limit.
 */
export const RESUME_LIMITS: Record<Role, number | null> = {
  FREE: 1,
  STARTER: 3,
  PRO: null,
};

export type ResumeSections = {
  personal: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    website: string;
  };
  summary: string;
  education: EducationDto[];
  experience: ExperienceDto[];
  skills: string[];
  projects: ProjectDto[];
};

/** A complete sections object: every section present, filled from `input` where given. */
export function normalizeSections(
  input: ResumeSectionsDto = {},
  user?: Pick<AuthenticatedUser, 'name' | 'email'>,
): ResumeSections {
  return {
    personal: {
      fullName: input.personal?.fullName ?? user?.name ?? '',
      headline: input.personal?.headline ?? '',
      email: input.personal?.email ?? user?.email ?? '',
      phone: input.personal?.phone ?? '',
      location: input.personal?.location ?? '',
      website: input.personal?.website ?? '',
    },
    summary: input.summary ?? '',
    education: input.education ?? [],
    experience: input.experience ?? [],
    skills: input.skills ?? [],
    projects: input.projects ?? [],
  };
}

// Prisma types JSON loosely; the DTO rules above guarantee the shape.
const LIST_FIELDS = {
  id: true,
  title: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class ResumeService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.resume.findMany({
      where: { userId },
      select: LIST_FIELDS,
      orderBy: { updatedAt: 'desc' },
    });
  }

  async create(user: AuthenticatedUser, dto: CreateResumeDto) {
    const { plan } = getEffectivePlan(user);
    const limit = RESUME_LIMITS[plan];
    if (limit !== null) {
      const count = await this.prisma.resume.count({
        where: { userId: user.id },
      });
      if (count >= limit) {
        throw new ForbiddenException(
          `Your plan allows ${limit} ${limit === 1 ? 'resume' : 'resumes'}. Delete one or upgrade.`,
        );
      }
    }
    return this.prisma.resume.create({
      data: {
        userId: user.id,
        title: dto.title,
        sections: normalizeSections(
          dto.sections,
          user,
        ) as unknown as Prisma.InputJsonObject,
      },
    });
  }

  /** The caller's own resume, or 404 (another user's resume looks the same as a missing one). */
  async get(userId: string, id: string) {
    const resume = await this.prisma.resume.findFirst({
      where: { id, userId },
    });
    if (!resume) {
      throw new NotFoundException('Resume not found');
    }
    return resume;
  }

  async update(userId: string, id: string, dto: UpdateResumeDto) {
    await this.get(userId, id);
    return this.prisma.resume.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.sections !== undefined && {
          sections: normalizeSections(
            dto.sections,
          ) as unknown as Prisma.InputJsonObject,
        }),
      },
    });
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.resume.deleteMany({
      where: { id, userId },
    });
    if (count === 0) {
      throw new NotFoundException('Resume not found');
    }
    return { message: 'Resume deleted' };
  }
}
