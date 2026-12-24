import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { tokenStore } from '../lib/token';
import type { Portfolio } from '../portfolio/types';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { PortfolioEditorPage } from './PortfolioEditorPage';
import { PublicPortfolioPage } from './PublicPortfolioPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
const get = vi.mocked(api.get);
const put = vi.mocked(api.put);

const portfolio: Portfolio = {
  slug: 'asha-rao',
  displayName: 'Asha Rao',
  headline: 'Frontend developer',
  bio: 'I build <b>accessible</b> UIs.',
  projects: [{ name: 'TUCF', url: 'https://example.com/tucf', description: 'Career platform' }],
  links: [{ label: 'GitHub', url: 'https://github.com/example' }],
  views: 4,
  updatedAt: '2026-12-24T10:00:00Z',
};

function api404ForPortfolio() {
  tokenStore.set('tok');
  get.mockImplementation((url: string) => {
    if (url === '/auth/me') return Promise.resolve({ data: { id: 'u1', name: 'Asha Rao', email: 'a@b.co', role: 'FREE' } });
    if (url === '/portfolio') return Promise.reject(httpError(404));
    return Promise.resolve({ data: { plan: 'STARTER', role: 'FREE', isTrial: true, isActive: true, subscriptionEnd: null, subscriptionStart: null } });
  });
}

describe('PortfolioEditorPage', () => {
  beforeEach(() => {
    get.mockReset();
    put.mockReset();
  });

  it('suggests an address from the name and publishes the portfolio', async () => {
    api404ForPortfolio();
    put.mockResolvedValue({ data: { ...portfolio, projects: [], links: [], views: 0 } });
    renderPage(<PortfolioEditorPage />);
    const user = userEvent.setup();

    expect(await screen.findByLabelText('Web address')).toHaveValue('asha-rao');
    await user.type(screen.getByLabelText('Headline'), 'Frontend developer');
    await user.click(screen.getByRole('button', { name: 'Add project' }));
    await user.type(screen.getByLabelText('Project 1 name'), 'TUCF');
    await user.click(screen.getByRole('button', { name: 'Add link' })); // left empty: dropped
    await user.click(screen.getByRole('button', { name: 'Publish portfolio' }));

    expect(await screen.findByText('Saved. Your page is live.')).toBeInTheDocument();
    expect(put).toHaveBeenCalledWith(
      '/portfolio',
      expect.objectContaining({
        slug: 'asha-rao',
        headline: 'Frontend developer',
        projects: [{ name: 'TUCF' }],
        links: [],
      }),
    );
    expect(screen.getByRole('link', { name: 'View public page' })).toHaveAttribute('href', '/p/asha-rao');
  });

  it('says when the address is taken (409)', async () => {
    api404ForPortfolio();
    put.mockRejectedValue(httpError(409));
    renderPage(<PortfolioEditorPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Publish portfolio' }));
    expect(await screen.findByText('That address is already taken. Try another.')).toBeInTheDocument();
  });

  it('checks the address before sending it', async () => {
    api404ForPortfolio();
    renderPage(<PortfolioEditorPage />);
    const user = userEvent.setup();
    const slug = await screen.findByLabelText('Web address');
    await user.clear(slug);
    await user.type(slug, 'a b');
    await user.click(screen.getByRole('button', { name: 'Publish portfolio' }));
    expect(screen.getByText('Use 3 to 40 letters, digits and single hyphens.')).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });
});

describe('PublicPortfolioPage', () => {
  beforeEach(() => {
    get.mockReset();
    tokenStore.clear();
  });

  const open = () => renderPage(<PublicPortfolioPage />, { path: '/p/:slug', route: '/p/asha-rao' });

  it('shows the portfolio without a login, sets the title, and asks once', async () => {
    get.mockImplementation((url: string) =>
      url === '/portfolio/public/asha-rao' ? Promise.resolve({ data: portfolio }) : Promise.reject(httpError(401)),
    );
    open();

    expect(await screen.findByRole('heading', { name: 'Asha Rao' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'TUCF' })).toHaveAttribute('href', 'https://example.com/tucf');
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    // The bio is text, not HTML.
    expect(screen.getByText('I build <b>accessible</b> UIs.')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Asha Rao — Portfolio'));
    expect(get.mock.calls.filter(([url]) => url === '/portfolio/public/asha-rao')).toHaveLength(1);
  });

  it('never turns a non-http link into a clickable link', async () => {
    get.mockImplementation((url: string) =>
      url.startsWith('/portfolio/public/')
        ? Promise.resolve({ data: { ...portfolio, links: [{ label: 'Bad', url: 'javascript:alert(1)' }] } })
        : Promise.reject(httpError(401)),
    );
    open();
    const bad = await screen.findByText('Bad');
    expect(bad.closest('a')).not.toHaveAttribute('href');
  });

  it('shows "not found" for an unknown address', async () => {
    get.mockRejectedValue(httpError(404));
    open();
    expect(await screen.findByText('There is no portfolio at this address.')).toBeInTheDocument();
  });
});
