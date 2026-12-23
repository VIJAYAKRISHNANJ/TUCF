/**
 * The login token lives in localStorage so a reload keeps you logged in.
 * Trade-off (see notes/phase-13.md): any script running on the page can read it,
 * so the app must never render untrusted HTML. An httpOnly cookie would avoid that.
 */
const TOKEN_KEY = 'tucf_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Fired when the API rejects our token, so AuthContext can log out everywhere. */
export const LOGOUT_EVENT = 'tucf:logout';
