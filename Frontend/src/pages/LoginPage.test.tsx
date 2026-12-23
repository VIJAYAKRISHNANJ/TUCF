import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { renderPage } from '../test/render';
import { LoginPage } from './LoginPage';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const post = vi.mocked(api.post);
const get = vi.mocked(api.get);

function httpError(status: number, message: string) {
  return new AxiosError('failed', String(status), undefined, undefined, {
    status,
    data: { message },
    headers: {},
    config: { headers: new AxiosHeaders() },
    statusText: '',
  } as AxiosResponse);
}

describe('LoginPage', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('shows field errors and does not call the API when the form is empty', async () => {
    renderPage(<LoginPage />, { path: '/login', route: '/login' });

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('logs in with the typed email and password, saves the token and leaves the page', async () => {
    post.mockResolvedValueOnce({ data: { access_token: 'tok-123' } });
    get.mockResolvedValueOnce({ data: { id: '1', name: 'Asha', email: 'asha@test.local', role: 'FREE' } });
    renderPage(<LoginPage />, { path: '/login', route: '/login' });

    await userEvent.type(screen.getByLabelText('Email'), ' asha@test.local ');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(post).toHaveBeenCalledWith('/auth/login', { email: 'asha@test.local', password: 'secret123' });
    expect(await screen.findByText('Went to another page')).toBeInTheDocument();
    expect(localStorage.getItem('tucf_token')).toBe('tok-123');
  });

  it('shows "Wrong email or password." when the API answers 401', async () => {
    post.mockRejectedValueOnce(httpError(401, 'Invalid credentials'));
    renderPage(<LoginPage />, { path: '/login', route: '/login' });

    await userEvent.type(screen.getByLabelText('Email'), 'asha@test.local');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.');
    expect(localStorage.getItem('tucf_token')).toBeNull();
  });

  it('explains the rate limit when the API answers 429', async () => {
    post.mockRejectedValueOnce(httpError(429, 'ThrottlerException: Too Many Requests'));
    renderPage(<LoginPage />, { path: '/login', route: '/login' });

    await userEvent.type(screen.getByLabelText('Email'), 'asha@test.local');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts. Wait a minute and try again.'),
    );
  });
});
