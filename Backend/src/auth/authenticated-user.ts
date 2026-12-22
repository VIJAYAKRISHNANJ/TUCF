import type { Request } from 'express';
import type { Role } from '@prisma/client';

/** What JwtStrategy.validate() puts on req.user for every logged-in request. */
export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  subscriptionStart: Date | null;
  subscriptionEnd: Date | null;
};

export type AuthenticatedRequest = Request & { user: AuthenticatedUser };
