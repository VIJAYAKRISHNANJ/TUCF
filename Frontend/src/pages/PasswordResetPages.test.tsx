import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { httpError } from '../test/http';
import { renderPage } from '../test/render';
import { ForgotPasswordPage, ResetPasswordPage } from './PasswordResetPages';

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

const TOKEN = 'a'.repeat(43);

describe('password reset pages', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockRejectedValue(httpError(401)); // logged out
  });

  it('asks for a link and shows the same neutral answer', async () => {
    post.mockResolvedValue({ data: { message: 'If an account exists for that email, we sent a link.' } });
    renderPage(<ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'asha@test.local');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText(/If an account exists/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'asha@test.local' });
  });

  it('sets a new password with the token from the link, and hides the token', async () => {
    window.history.replaceState(null, '', `/reset-password?token=${TOKEN}`);
    post.mockResolvedValue({ data: { message: 'Your password was changed.' } });
    renderPage(<ResetPasswordPage />, { path: '/reset-password', route: `/reset-password?token=${TOKEN}` });

    await userEvent.type(screen.getByLabelText('New password'), 'newpass123');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'newpass123');
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));

    expect(await screen.findByText('Your password was changed.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/auth/reset-password', { token: TOKEN, password: 'newpass123' });
    expect(window.location.search).toBe(''); // the token left the address bar
  });

  it('checks that both passwords match before sending', async () => {
    renderPage(<ResetPasswordPage />, { path: '/reset-password', route: `/reset-password?token=${TOKEN}` });
    await userEvent.type(screen.getByLabelText('New password'), 'newpass123');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'newpass124');
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));
    expect(screen.getByRole('alert')).toHaveTextContent('not the same');
    expect(post).not.toHaveBeenCalled();
  });

  it('offers a new link when the token has expired', async () => {
    post.mockRejectedValue(httpError(400, 'This reset link is invalid or has expired. Ask for a new one.'));
    renderPage(<ResetPasswordPage />, { path: '/reset-password', route: `/reset-password?token=${TOKEN}` });
    await userEvent.type(screen.getByLabelText('New password'), 'newpass123');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'newpass123');
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));
    expect(await screen.findByRole('link', { name: 'Ask for a new link' })).toHaveAttribute('href', '/forgot-password');
  });
});
