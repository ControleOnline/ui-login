// Single login (app-community#2331, SSO 3/5): an app with SSO_URL configured never shows its own login form.
// It sends the person to sso.controleonline.com, which logs in, picks the company and comes back to
// <app>/sso/callback?code=...&state=... The app exchanges the one-time code at auth.controleonline.com
// (POST /sso/exchange, bound to the same redirect_uri) and loads its tenant session (GET /sso/session).
// `state` is a random value kept in sessionStorage: a callback without the matching state is refused
// (login CSRF). Contract: api-auth docs/technical/sso-model-and-token.md ("Sessão central").

const STATE_KEY = 'sso.state';
const CALLBACK_PATH = '/sso/callback';
// Set by "Sair" (ssoLogOut), read once by the next redirect: reason=logout|logout-all on the SSO front.
const LOGOUT_REASON_KEY = 'sso.logout_reason';
const LOGOUT_REASONS = ['logout', 'logout-all'];
const DEFAULT_AUTH_URL = 'https://auth.controleonline.com';

const text = value => String(value ?? '').trim();
const invalid = value => ['', 'undefined', 'null', 'false'].includes(text(value).toLowerCase());

// SSO is on for an app only when its build sets SSO_URL (config/env.local.js); off = legacy login.
const resolveSsoConfig = env => {
  const ssoUrl = invalid(env?.SSO_URL) ? '' : text(env.SSO_URL).replace(/\/+$/, '');
  const authUrl = invalid(env?.SSO_AUTH_URL) ? DEFAULT_AUTH_URL : text(env.SSO_AUTH_URL).replace(/\/+$/, '');
  return {enabled: ssoUrl !== '', ssoUrl, authUrl};
};

const ssoCallbackUrl = origin => `${text(origin).replace(/\/+$/, '')}${CALLBACK_PATH}`;

const randomState = () => {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
};

// URL of the SSO front. `reason` = expired|logout lets it show "Sessão expirada" / "Saiu do app".
const buildSsoLoginUrl = ({ssoUrl, origin, appType, appDomain, state, reason, email}) => {
  const params = new URLSearchParams({return: ssoCallbackUrl(origin), state});
  if (!invalid(appType)) params.set('app', text(appType).toUpperCase());
  if (!invalid(appDomain)) params.set('domain', text(appDomain));
  if (!invalid(reason)) params.set('reason', text(reason));
  if (!invalid(email)) params.set('email', text(email));
  return `${ssoUrl}/?${params.toString()}`;
};

const startSsoLogin = ({storage, ...options}) => {
  const state = randomState();
  storage?.setItem?.(STATE_KEY, state);
  return buildSsoLoginUrl({...options, state});
};

// {code} when the callback carries a code and the state this browser started; {error} otherwise.
const readSsoCallback = (search, storage) => {
  const params = new URLSearchParams(text(search).replace(/^\?/, ''));
  const expected = storage?.getItem?.(STATE_KEY) || '';
  storage?.removeItem?.(STATE_KEY);
  const code = text(params.get('code'));
  if (params.get('error')) return {error: text(params.get('error'))};
  if (!code) return {error: 'missing_code'};
  if (!expected || text(params.get('state')) !== expected) return {error: 'state_mismatch'};
  return {code};
};

const rememberLogoutReason = (scope, storage) => {
  try {
    storage?.setItem?.(LOGOUT_REASON_KEY, scope === 'all' ? 'logout-all' : 'logout');
  } catch {}
};

const takeLogoutReason = storage => {
  try {
    const reason = text(storage?.getItem?.(LOGOUT_REASON_KEY));
    storage?.removeItem?.(LOGOUT_REASON_KEY);
    return LOGOUT_REASONS.includes(reason) ? reason : '';
  } catch {
    return '';
  }
};

module.exports = {
  CALLBACK_PATH,
  rememberLogoutReason,
  takeLogoutReason,
  buildSsoLoginUrl,
  readSsoCallback,
  resolveSsoConfig,
  ssoCallbackUrl,
  startSsoLogin,
};
