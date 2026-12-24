import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { tokenStore } from '../lib/token';
import { renderPage } from '../test/render';
import { DashboardPage, type DashboardData } from './DashboardPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);

function data(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    userName: 'Asha',
    plan: 'STARTER',
    isTrial: true,
    daysLeft: 2,
    jobsSaved: 3,
    jobsApplied: 2,
    appliedLast7Days: 1,
    topCompanies: [{ company: 'Acme', applications: 2 }],
    recentApplications: [{ jobId: 'j1', title: 'React Developer', company: 'Acme', appliedAt: '2026-12-22T10:00:00Z' }],
    atsScore: 72,
    portfolioViews: 9,
    roadmapProgress: 30,
    ...overrides,
  };
}

function withDashboard(d: DashboardData) {
  tokenStore.set('tok');
  get.mockImplementation((url: string) => {
    if (url === '/auth/me') return Promise.resolve({ data: { id: 'u1', name: 'Asha', email: 'a@b.co', role: 'FREE' } });
    if (url === '/dashboard') return Promise.resolve({ data: { data: d } });
    if (url === '/subscription/status')
      return Promise.resolve({ data: { plan: d.plan, role: 'FREE', isTrial: d.isTrial, isActive: d.plan !== 'FREE', subscriptionEnd: null, subscriptionStart: null } });
    return Promise.resolve({ data: [] });
  });
}

describe('DashboardPage', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('shows the real counts in stat cards', async () => {
    withDashboard(data());
    renderPage(<DashboardPage />);

    expect(await screen.findByText('Hi, Asha')).toBeInTheDocument();
    expect(screen.getByText('Starter trial · 2 days left')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Saved jobs 3/ })).toHaveAttribute('href', '/saved');
    expect(screen.getByRole('link', { name: /Applied 2/ })).toHaveAttribute('href', '/applied');
    expect(screen.getByText('React Developer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Latest ATS score 72/ })).toHaveAttribute('href', '/ats');
    expect(screen.getByRole('link', { name: /Portfolio views 9/ })).toHaveAttribute('href', '/portfolio');
    expect(screen.getByRole('link', { name: /Roadmap progress 30%/ })).toHaveAttribute('href', '/roadmaps');
  });

  it('gives a Free user the basic counts, and locks the paid tools', async () => {
    withDashboard(data({ plan: 'FREE', isTrial: false, daysLeft: 0 }));
    renderPage(<DashboardPage />);

    expect(await screen.findByText('Free plan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Applied 2/ })).toBeInTheDocument();
    expect(screen.queryByText('Recent applications')).not.toBeInTheDocument();
    expect(screen.queryByText('Latest ATS score')).not.toBeInTheDocument();
    expect(await screen.findAllByLabelText('Locked')).toHaveLength(3);
  });
});
