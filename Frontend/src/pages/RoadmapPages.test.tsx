import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import type { Roadmap, RoadmapSummary } from '../roadmaps/types';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { RoadmapPage } from './RoadmapPage';
import { RoadmapsPage } from './RoadmapsPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const put = vi.mocked(api.put);

const roadmap = (over: Partial<Roadmap> = {}): Roadmap => ({
  slug: 'frontend-developer',
  title: 'Frontend Developer',
  description: 'From HTML to React',
  started: true,
  startedAt: '2026-12-24T00:00:00Z',
  totalSteps: 10,
  doneSteps: 2,
  progress: 20,
  steps: Array.from({ length: 10 }, (_, i) => ({
    id: `s${i}`,
    position: i,
    title: `Step ${i + 1}`,
    description: '',
    done: i < 2,
  })),
  ...over,
});

const open = () => renderPage(<RoadmapPage />, { path: '/roadmaps/:slug', route: '/roadmaps/frontend-developer' });

describe('RoadmapPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
    get.mockImplementation((url: string) =>
      url === '/roadmaps/frontend-developer' ? Promise.resolve({ data: roadmap() }) : Promise.reject(httpError(401)),
    );
  });

  it('ticks a step at once (optimistic) and shows 30%', async () => {
    let answer: (value: unknown) => void = () => {};
    put.mockReturnValue(new Promise((resolve) => (answer = resolve)) as never);
    open();

    await userEvent.click(await screen.findByLabelText('3. Step 3'));

    // Before the server answers:
    expect(screen.getByText('3 of 10 steps · 30%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
    expect(put).toHaveBeenCalledWith('/roadmaps/frontend-developer/steps/s2', { done: true });
    answer({ data: roadmap({ doneSteps: 3, progress: 30 }) });
  });

  it('undoes the tick when the server refuses', async () => {
    put.mockRejectedValue(httpError(500, 'Server error'));
    open();
    await userEvent.click(await screen.findByLabelText('3. Step 3'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
    expect(screen.getByText('2 of 10 steps · 20%')).toBeInTheDocument();
    expect(screen.getByLabelText('3. Step 3')).not.toBeChecked();
  });

  it('starts a roadmap, and explains the plan limit on 403', async () => {
    get.mockResolvedValue({ data: roadmap({ started: false, doneSteps: 0, progress: 0 }) });
    post.mockRejectedValueOnce(httpError(403, 'Your plan allows 1 active roadmap. Stop one or upgrade to Pro.'));
    open();

    expect(await screen.findByLabelText('1. Step 1')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Start this roadmap' }));
    expect(await screen.findByText(/Your plan allows 1 active roadmap/)).toBeInTheDocument();

    post.mockResolvedValueOnce({ data: roadmap({ doneSteps: 0, progress: 0 }) });
    await userEvent.click(screen.getByRole('button', { name: 'Start this roadmap' }));
    await waitFor(() => expect(screen.getByLabelText('1. Step 1')).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Stop this roadmap' })).toBeInTheDocument();
  });
});

describe('RoadmapsPage', () => {
  it('lists templates with their progress', async () => {
    const list: RoadmapSummary[] = [
      { slug: 'data-analyst', title: 'Data Analyst', description: 'SQL and more', totalSteps: 10, doneSteps: 0, progress: 0, started: false },
      { slug: 'frontend-developer', title: 'Frontend Developer', description: 'React', totalSteps: 10, doneSteps: 3, progress: 30, started: true },
    ];
    get.mockReset();
    get.mockImplementation((url: string) => (url === '/roadmaps' ? Promise.resolve({ data: list }) : Promise.reject(httpError(401))));
    renderPage(<RoadmapsPage />);

    const card = await screen.findByRole('link', { name: /Frontend Developer/ });
    expect(card).toHaveAttribute('href', '/roadmaps/frontend-developer');
    expect(card).toHaveTextContent('Active');
    expect(card).toHaveTextContent('3 of 10 steps · 30%');
  });
});
