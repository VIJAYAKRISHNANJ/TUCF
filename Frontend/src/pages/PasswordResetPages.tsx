import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const button =
  'w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60';

/** Step 1: ask for a reset link. The answer is the same whether or not the email exists. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError('Enter a valid email address');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', { email: email.trim() });
      setSent(res.data.message);
    } catch (err) {
      setError(statusOf(err) === 429 ? 'Too many requests. Wait a minute and try again.' : messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <h1 className="text-3xl font-bold">Forgot your password?</h1>
      {sent ? (
        <Alert tone="success">{sent} The link works for 30 minutes.</Alert>
      ) : (
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          <p className="text-sm text-slate-500">Enter your email and we will send you a link to choose a new password.</p>
          {error && <Alert>{error}</Alert>}
          <FormField label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={busy} className={button}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="text-sm">
        <Link to="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
          Back to log in
        </Link>
      </p>
    </section>
  );
}

/** Step 2: the link from the email lands here with ?token=… */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  // Read the token once, then take it out of the address bar, so it isn't
  // left in history, bookmarks or screenshots.
  const [token] = useState(() => params.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.search.includes('token=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8 || password.length > 72) {
      setError('Use 8 to 72 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords are not the same.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ message: string }>('/auth/reset-password', { token, password });
      setDone(res.data.message);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <section className="mx-auto max-w-sm space-y-4">
        <h1 className="text-3xl font-bold">Reset your password</h1>
        <Alert>This page needs the link from your email.</Alert>
        <Link to="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-400">
          Ask for a new link
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      {done ? (
        <>
          <Alert tone="success">{done}</Alert>
          <Link to="/login" className="inline-block text-indigo-600 hover:underline dark:text-indigo-400">
            Log in
          </Link>
        </>
      ) : (
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          {error && (
            <Alert>
              {error}{' '}
              {/expired/.test(error) && (
                <Link to="/forgot-password" className="font-medium underline">
                  Ask for a new link
                </Link>
              )}
            </Alert>
          )}
          <FormField label="New password" name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormField label="Repeat new password" name="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <button type="submit" disabled={busy} className={button}>
            {busy ? 'Saving…' : 'Set new password'}
          </button>
          <p className="text-xs text-slate-500">You will be logged out on every device.</p>
        </form>
      )}
    </section>
  );
}
