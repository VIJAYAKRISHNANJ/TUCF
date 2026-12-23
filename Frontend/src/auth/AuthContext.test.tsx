import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { tokenStore } from '../lib/token';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);

describe('AuthContext on page load', () => {
  beforeEach(() => {
    get.mockReset();
  });

  const page = (
    <ProtectedRoute>
      <p>Secret page</p>
    </ProtectedRoute>
  );

  it('keeps the token and says so when the server is down (500)', async () => {
    tokenStore.set('tok');
    get.mockImplementation(() => Promise.reject(httpError(500)));
    renderPage(page);

    expect(await screen.findByRole('status')).toHaveTextContent('Cannot reach the server. Retrying…');
    expect(tokenStore.get()).toBe('tok');
  });

  describe('retrying', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('keeps retrying every 5 seconds and recovers when the API is back', async () => {
      tokenStore.set('tok');
      get
        .mockImplementationOnce(() => Promise.reject(httpError(500)))
        .mockImplementationOnce(() => Promise.reject(httpError(500)))
        .mockImplementation(() =>
          Promise.resolve({ data: { id: 'u1', name: 'Asha', email: 'a@b.co', role: 'FREE' } }),
        );
      renderPage(page);
      expect(await screen.findByRole('status')).toHaveTextContent('Retrying');

      await act(() => vi.advanceTimersByTimeAsync(5_000)); // 2nd try: still down
      expect(screen.getByRole('status')).toHaveTextContent('Retrying');

      await act(() => vi.advanceTimersByTimeAsync(5_000)); // 3rd try: back
      expect(await screen.findByText('Secret page')).toBeInTheDocument();
    });
  });

  it('logs out only when the API says the token is bad (401)', async () => {
    tokenStore.set('tok');
    get.mockImplementation(() => Promise.reject(httpError(401)));
    renderPage(page);

    expect(await screen.findByText('Went to another page')).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });
});
