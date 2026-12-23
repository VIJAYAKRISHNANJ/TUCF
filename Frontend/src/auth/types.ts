export type Role = 'FREE' | 'STARTER' | 'PRO';

/** What GET /auth/me returns. */
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  subscriptionStart: string | null;
  subscriptionEnd: string | null;
};
