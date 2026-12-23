import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from '../components/Navbar';
import { api } from '../lib/api';
import { tokenStore } from '../lib/token';
import { PricingPage } from '../pages/PricingPage';
import { renderPage } from '../test/render';
import { FeatureGate } from './FeatureGate';
import { daysLeft, hasPlan, type SubscriptionStatus } from './plans';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000 - 60_000).toISOString();

function status(overrides: Partial<SubscriptionStatus>): SubscriptionStatus {
  return { role: 'FREE', plan: 'FREE', isTrial: false, isActive: false, subscriptionStart: null, subscriptionEnd: null, ...overrides };
}

/** A logged-in user; each GET /subscription/status returns the next item of `statuses`. */
function loggedIn(...statuses: SubscriptionStatus[]) {
  tokenStore.set('tok');
  const queue = [...statuses];
  get.mockImplementation((url: string) => {
    if (url === '/auth/me') return Promise.resolve({ data: { id: 'u1', name: 'Asha', email: 'a@b.co', role: 'FREE' } });
    if (url === '/subscription/status') return Promise.resolve({ data: queue.length > 1 ? queue.shift() : queue[0] });
    return Promise.resolve({ data: [] });
  });
}

describe('plan rules', () => {
  it('ranks plans like the server', () => {
    expect(hasPlan('PRO', 'STARTER')).toBe(true);
    expect(hasPlan('STARTER', 'PRO')).toBe(false);
    expect(hasPlan('FREE', 'STARTER')).toBe(false);
  });

  it('counts days left, a part day as a day, never below 0', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    expect(daysLeft('2026-12-25T11:00:00Z', now)).toBe(2);
    expect(daysLeft('2026-12-23T13:00:00Z', now)).toBe(1);
    expect(daysLeft('2026-12-20T00:00:00Z', now)).toBe(0);
    expect(daysLeft(null, now)).toBe(0);
  });
});

describe('plans UI', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('shows a FREE user the locked screen instead of a paid feature', async () => {
    loggedIn(status({}));
    renderPage(
      <FeatureGate feature="ats">
        <p>ATS tool</p>
      </FeatureGate>,
    );
    expect(await screen.findByRole('region', { name: 'Upgrade required' })).toHaveTextContent(
      'ATS keyword scoring needs the Starter plan or higher.',
    );
    expect(screen.queryByText('ATS tool')).not.toBeInTheDocument();
  });

  it('lets a trial user use Starter features, but not Pro ones', async () => {
    loggedIn(status({ plan: 'STARTER', isTrial: true, isActive: true, subscriptionEnd: inDays(2) }));
    renderPage(
      <>
        <FeatureGate feature="portfolio">
          <p>Portfolio tool</p>
        </FeatureGate>
        <FeatureGate feature="atsSemantic">
          <p>Semantic tool</p>
        </FeatureGate>
      </>,
    );
    expect(await screen.findByText('Portfolio tool')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Upgrade required' })).toHaveTextContent('needs the Pro plan');
  });

  it('shows the plan and days left in the navbar badge', async () => {
    loggedIn(status({ plan: 'STARTER', isTrial: true, isActive: true, subscriptionEnd: inDays(2) }));
    renderPage(<Navbar />);
    expect(await screen.findByTestId('plan-badge')).toHaveTextContent('Starter trial · 2 days left');
  });

  it('changes the badge after an upgrade, without logging in again', async () => {
    loggedIn(
      status({}),
      status({ role: 'PRO', plan: 'PRO', isActive: true, subscriptionEnd: inDays(30) }),
    );
    post.mockResolvedValueOnce({ data: {} });
    renderPage(
      <>
        <Navbar />
        <PricingPage />
      </>,
    );

    expect(await screen.findByTestId('plan-badge')).toHaveTextContent('Free · Upgrade');
    await userEvent.click(screen.getByRole('button', { name: 'Upgrade to Pro' }));

    expect(post).toHaveBeenCalledWith('/subscription/upgrade', { plan: 'PRO' });
    expect(await screen.findByText('You are now on Pro for 30 days.')).toBeInTheDocument();
    expect(screen.getByTestId('plan-badge')).toHaveTextContent('Pro · 30 days left');
    expect(tokenStore.get()).toBe('tok');
  });

  it('offers no Starter button to a Pro user (no downgrade)', async () => {
    loggedIn(status({ role: 'PRO', plan: 'PRO', isActive: true, subscriptionEnd: inDays(30) }));
    renderPage(<PricingPage />);
    expect(await screen.findByText('Current plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Upgrade to Starter' })).not.toBeInTheDocument();
  });
});
