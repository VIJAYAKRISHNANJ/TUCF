import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('logs out only when the API says the token is bad (401)', async () => {
    tokenStore.set('tok');
    get.mockImplementation(() => Promise.reject(httpError(401)));
    renderPage(page);

    expect(await screen.findByText('Went to another page')).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });
});
