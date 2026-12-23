import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import type { Resume } from '../resumes/types';
import { renderPage } from '../test/render';
import { ResumeEditorPage } from './ResumeEditorPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
const get = vi.mocked(api.get);
const patch = vi.mocked(api.patch);

const resume: Resume = {
  id: 'r1',
  title: 'Frontend CV',
  createdAt: '2026-12-23T00:00:00Z',
  updatedAt: '2026-12-23T00:00:00Z',
  sections: {
    personal: { fullName: 'Asha Rao', headline: '', email: 'asha@test.local', phone: '', location: '', website: '' },
    summary: '',
    education: [],
    experience: [{ company: 'Acme', role: 'Intern' }],
    skills: [],
    projects: [],
  },
};

describe('ResumeEditorPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    get.mockReset();
    patch.mockReset();
    get.mockImplementation((url: string) =>
      url === '/resumes/r1' ? Promise.resolve({ data: resume }) : Promise.reject(new Error(url)),
    );
    patch.mockResolvedValue({ data: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const open = () => renderPage(<ResumeEditorPage />, { path: '/resumes/:id', route: '/resumes/r1' });
  const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  it('adds an experience entry and shows it in the live preview', async () => {
    open();
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Add experience' }));

    const second = screen.getByRole('group', { name: 'Experience 2' });
    await u.type(within(second).getByLabelText('Company'), 'Zoho');
    await u.type(within(second).getByLabelText('Role'), 'Developer');

    expect(within(screen.getByRole('article', { name: 'Resume preview' })).getByText('Developer · Zoho')).toBeInTheDocument();
  });

  it('removes an experience entry from the form and the preview', async () => {
    open();
    const u = user();
    const preview = await screen.findByRole('article', { name: 'Resume preview' });
    expect(within(preview).getByText('Intern · Acme')).toBeInTheDocument();

    await u.click(screen.getByRole('button', { name: 'Remove experience 1' }));

    expect(screen.queryByRole('group', { name: 'Experience 1' })).not.toBeInTheDocument();
    expect(within(preview).queryByText('Intern · Acme')).not.toBeInTheDocument();
  });

  it('autosaves once, 1 second after typing stops', async () => {
    open();
    const u = user();
    await u.type(await screen.findByLabelText('Summary'), 'React dev');

    expect(patch).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes…');

    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith(
      '/resumes/r1',
      expect.objectContaining({ title: 'Frontend CV', sections: expect.objectContaining({ summary: 'React dev' }) }),
    );
    expect(await screen.findByText('All changes saved')).toBeInTheDocument();
  });

  it('says so when saving fails', async () => {
    patch.mockRejectedValueOnce(new Error('offline'));
    open();
    const u = user();
    await u.type(await screen.findByLabelText('Summary'), 'x');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(await screen.findByText(/Could not save/)).toBeInTheDocument();
  });
});
