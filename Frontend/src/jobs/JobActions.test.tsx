import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { tokenStore } from '../lib/token';
import { MyJobsPage } from '../pages/MyJobsPage';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { JobActions } from './JobActions';
import type { Job } from './types';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const del = vi.mocked(api.delete);

const job: Job = { id: 'j1', title: 'React Developer', company: 'Acme', location: 'Chennai', redirectUrl: '' };
const savedRow = { id: 'r1', jobId: 'j1', title: 'React Developer', company: 'Acme', location: 'Chennai', redirectUrl: null };

/** A logged-in user whose saved list starts as `saved`. */
function loggedIn(saved: unknown[] = [], applied: unknown[] = []) {
  tokenStore.set('tok');
  get.mockImplementation((url: string) => {
    if (url === '/auth/me') return Promise.resolve({ data: { id: 'u1', name: 'Asha', email: 'a@b.co', role: 'FREE' } });
    if (url === '/jobs/saved') return Promise.resolve({ data: saved });
    if (url === '/jobs/applied') return Promise.resolve({ data: applied });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

describe('saving and applying', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    del.mockReset();
  });

  it('asks a logged-out visitor to log in', () => {
    renderPage(<JobActions job={job} />);
    expect(screen.getByRole('link', { name: 'Log in to save' })).toBeInTheDocument();
  });

  it('shows "Saved" at once, before the API answers', async () => {
    loggedIn();
    post.mockReturnValueOnce(new Promise(() => {})); // never answers
    renderPage(<JobActions job={job} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true');
    expect(post).toHaveBeenCalledWith('/jobs/save', {
      jobId: 'j1',
      title: 'React Developer',
      company: 'Acme',
      location: 'Chennai',
      redirectUrl: undefined,
    });
  });

  it('shows a friendly note when the job was already saved (409) and keeps it saved', async () => {
    loggedIn();
    post.mockRejectedValueOnce(httpError(409, 'Job already saved'));
    renderPage(<JobActions job={job} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Already in your saved jobs.');
    expect(screen.getByRole('button', { name: 'Saved' })).toBeInTheDocument();
  });

  it('undoes the save and shows the error when the API fails', async () => {
    loggedIn();
    post.mockRejectedValueOnce(httpError(500, 'boom'));
    renderPage(<JobActions job={job} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('loads saved jobs after a reload, and unsaving removes them from the list', async () => {
    loggedIn([savedRow]);
    del.mockResolvedValueOnce({ data: {} });
    renderPage(<MyJobsPage kind="saved" />);

    expect(await screen.findByText('React Developer')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Saved' }));

    expect(del).toHaveBeenCalledWith('/jobs/saved/j1');
    await waitFor(() => expect(screen.getByText(/You have not saved any jobs yet/)).toBeInTheDocument());
  });

  it('marks a job as applied and turns the button into "Applied"', async () => {
    loggedIn();
    post.mockResolvedValueOnce({ data: { application: { ...savedRow, appliedAt: '2026-12-23T00:00:00Z' } } });
    renderPage(<JobActions job={job} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Apply' }));

    expect(screen.getByRole('button', { name: 'Applied' })).toBeDisabled();
    expect(await screen.findByRole('status')).toHaveTextContent('Marked as applied.');
  });
});
