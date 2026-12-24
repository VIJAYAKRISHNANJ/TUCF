import { Injectable, Logger } from '@nestjs/common';

/**
 * Sends the app's emails. No email provider is connected yet (FRD open
 * question), so for now:
 * - outside production the reset link is printed to the server console, so
 *   you can test the flow locally;
 * - in production nothing secret is logged: only that no email was sent.
 * Tests replace this class to read the link.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  sendPasswordReset(_to: string, link: string): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.error(
        'Email is not configured: password reset email not sent',
      );
    } else {
      // The address is left out on purpose; the link is a dev-only convenience.
      this.logger.warn(`[dev only] Password reset link: ${link}`);
    }
    return Promise.resolve();
  }
}
