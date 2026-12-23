import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { LOGOUT_EVENT, tokenStore } from './token';

/** A fake network that answers every request with `status`. */
function answer(status: number): AxiosAdapter {
  return (config) => {
    const response = { status, data: {}, headers: {}, config, statusText: '' } as AxiosResponse;
    return status < 400
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError('failed', String(status), config, undefined, response));
  };
}

describe('api client', () => {
  it('sends the saved token as a Bearer header', async () => {
    tokenStore.set('tok-1');
    const res = await api.get('/auth/me', { adapter: answer(200) });
    expect(AxiosHeaders.from(res.config.headers).get('Authorization')).toBe('Bearer tok-1');
  });

  it('forgets the token and announces a logout when the API answers 401', async () => {
    tokenStore.set('expired');
    const onLogout = vi.fn();
    window.addEventListener(LOGOUT_EVENT, onLogout);

    await expect(api.get('/auth/me', { adapter: answer(401) })).rejects.toThrow();

    expect(tokenStore.get()).toBeNull();
    expect(onLogout).toHaveBeenCalledTimes(1);
    window.removeEventListener(LOGOUT_EVENT, onLogout);
  });

  it('keeps the token on other errors (for example 403)', async () => {
    tokenStore.set('tok-2');
    await expect(api.get('/ats/analyze', { adapter: answer(403) })).rejects.toThrow();
    expect(tokenStore.get()).toBe('tok-2');
  });
});
