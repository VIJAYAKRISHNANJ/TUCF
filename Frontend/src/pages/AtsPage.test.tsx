import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtsResult } from '../ats/types';
import { api } from '../lib/api';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { AtsPage } from './AtsPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

const JOB = 'Frontend developer: React, TypeScript, Jest and Docker.';
const result = (over: Partial<AtsResult> = {}): AtsResult => ({
  id: 'r1',
  jobTitle: 'Frontend developer',
  score: 72,
  matched: ['react', 'typescript'],
  missing: ['docker'],
  related: [],
  semantic: false,
  createdAt: '2026-12-24T10:00:00Z',
  ...over,
});
const pdf = (size = 1000, name = 'cv.pdf', type = 'application/pdf') => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('AtsPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue({ data: [] });
  });

  async function fill(file: File, job = JOB) {
    const user = userEvent.setup({ applyAccept: false });
    renderPage(<AtsPage />);
    await user.upload(screen.getByLabelText('Resume (PDF, up to 2 MB)'), file);
    await user.type(screen.getByLabelText('Job description'), job);
    await user.click(screen.getByRole('button', { name: 'Analyze' }));
  }

  it('uploads the PDF and shows the score with keyword chips', async () => {
    post.mockResolvedValue({ data: result() });
    await fill(pdf());

    expect(await screen.findByRole('img', { name: 'ATS score 72 out of 100' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Found in your resume' })).getAllByRole('listitem')).toHaveLength(2);
    expect(within(screen.getByRole('list', { name: 'Missing' })).getByText('docker')).toBeInTheDocument();
    expect(screen.getByText(/Pro also gives half credit/)).toBeInTheDocument();

    const [url, body] = post.mock.calls[0];
    expect(url).toBe('/ats/analyze');
    expect((body as FormData).get('jobDescription')).toBe(JOB);
    expect((body as FormData).get('resume')).toBeInstanceOf(File);
    // and it joins the history list
    expect(screen.getByRole('button', { name: /Frontend developer.*72/ })).toBeInTheDocument();
  });

  it('shows similar words for Pro results', async () => {
    post.mockResolvedValue({
      data: result({ semantic: true, related: [{ keyword: 'docker', foundAs: 'dockerized' }], missing: [] }),
    });
    await fill(pdf());
    expect(await screen.findByText('docker ≈ dockerized')).toBeInTheDocument();
    expect(screen.queryByText(/Pro also gives half credit/)).not.toBeInTheDocument();
  });

  it('refuses a file that is not a PDF before sending anything', async () => {
    await fill(pdf(1000, 'cv.docx', 'application/msword'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only PDF files are accepted.');
    expect(post).not.toHaveBeenCalled();
  });

  it('refuses a file over 2 MB before sending anything', async () => {
    await fill(pdf(3 * 1024 * 1024));
    expect(await screen.findByRole('alert')).toHaveTextContent('over 2 MB');
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the server message on a failure, and Upgrade required on 403', async () => {
    post.mockRejectedValueOnce(httpError(422, 'No text found in this PDF.'));
    await fill(pdf());
    expect(await screen.findByRole('alert')).toHaveTextContent('No text found in this PDF.');

    post.mockRejectedValueOnce(httpError(403));
    await userEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    expect(await screen.findByRole('region', { name: 'Upgrade required' })).toBeInTheDocument();
  });

  it('lists past analyses and opens one on click', async () => {
    get.mockResolvedValue({ data: [result({ id: 'old', jobTitle: 'Data analyst', score: 41 })] });
    renderPage(<AtsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Data analyst.*41/ }));
    expect(screen.getByRole('img', { name: 'ATS score 41 out of 100' })).toBeInTheDocument();
  });
});
