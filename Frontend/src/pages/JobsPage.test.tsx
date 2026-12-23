import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import type { SearchResponse } from '../jobs/types';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { JobsPage } from './JobsPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);

function results(page: number, overrides: Partial<SearchResponse> = {}) {
  return {
    data: {
      jobs: [
        { id: `a${page}`, title: `React Developer p${page}`, company: 'Acme', location: 'Chennai', redirectUrl: 'https://example.com/1' },
        { id: `b${page}`, title: `Frontend Engineer p${page}`, company: 'Beta', location: 'Chennai', redirectUrl: '' },
      ],
      page,
      hasMore: true,
      total: 25,
      usedFallbackWithoutWhere: false,
      ...overrides,
    },
  };
}

describe('JobsPage', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('asks for a search first and does not call the API', () => {
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs' });
    expect(screen.getByText(/Search for a role/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('needs a keyword before searching', async () => {
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs' });
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByText(/Type what you are looking for/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('shows a loading state, then the results', async () => {
    let finish: (value: unknown) => void = () => {};
    get.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs' });

    await userEvent.type(screen.getByPlaceholderText(/Job title or skill/), 'react');
    await userEvent.type(screen.getByPlaceholderText(/City/), 'chennai');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(screen.getByRole('list', { name: 'Loading jobs' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/jobs/search', expect.objectContaining({ params: { q: 'react', location: 'chennai', page: 1 } }));

    finish(results(1));
    expect(await screen.findByText('React Developer p1')).toBeInTheDocument();
    expect(screen.getByText('Frontend Engineer p1')).toBeInTheDocument();
    expect(screen.getByText('25 jobs · page 1')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Loading jobs' })).not.toBeInTheDocument();
  });

  it('shows the empty state when nothing matches', async () => {
    get.mockResolvedValueOnce(results(1, { jobs: [], total: 0, hasMore: false }));
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs?q=cobol&location=goa' });
    expect(await screen.findByText(/No jobs found for “cobol” in goa/)).toBeInTheDocument();
  });

  it('shows a readable error when job search is unavailable (503)', async () => {
    get.mockRejectedValueOnce(httpError(503, 'Job search is not configured on this server.'));
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs?q=react' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Job search is not available right now.');
  });

  it('says when the city had no jobs and all of India is shown', async () => {
    get.mockResolvedValueOnce(results(1, { usedFallbackWithoutWhere: true }));
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs?q=react&location=ooty' });
    expect(await screen.findByText(/No jobs in “ooty”, so these are from all of India/)).toBeInTheDocument();
  });

  it('loads page 2 with different jobs, and Previous is off on page 1', async () => {
    get.mockResolvedValueOnce(results(1)).mockResolvedValueOnce(results(2, { hasMore: false }));
    renderPage(<JobsPage />, { path: '/jobs', route: '/jobs?q=react' });

    await screen.findByText('React Developer p1');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('React Developer p2')).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith('/jobs/search', expect.objectContaining({ params: expect.objectContaining({ page: 2 }) }));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
