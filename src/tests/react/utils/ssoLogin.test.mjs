import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {buildSsoLoginUrl, readSsoCallback, rememberLogoutReason, resolveSsoConfig, ssoCallbackUrl, startSsoLogin, takeLogoutReason} = require('../../../react/utils/ssoLogin.js');

const memoryStorage = () => {
  const data = new Map();
  return {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k)};
};

test('SSO is on only when the build sets SSO_URL; auth URL defaults to production', () => {
  assert.deepEqual(resolveSsoConfig({}), {enabled: false, ssoUrl: '', authUrl: 'https://auth.controleonline.com'});
  assert.equal(resolveSsoConfig({SSO_URL: 'undefined'}).enabled, false);
  assert.deepEqual(resolveSsoConfig({SSO_URL: 'https://sso.controleonline.com/', SSO_AUTH_URL: 'https://s-auth.controleonline.com/'}), {
    enabled: true,
    ssoUrl: 'https://sso.controleonline.com',
    authUrl: 'https://s-auth.controleonline.com',
  });
});

test('login URL carries the callback of this app, app type, domain, state and the expired reason', () => {
  const url = new URL(buildSsoLoginUrl({
    ssoUrl: 'https://sso.controleonline.com',
    origin: 'https://manager.controleonline.com/',
    appType: 'manager',
    appDomain: 'manager.controleonline.com',
    state: 'abc',
    reason: 'expired',
    email: 'ana@x.com',
  }));
  assert.equal(url.origin, 'https://sso.controleonline.com');
  assert.equal(url.searchParams.get('return'), 'https://manager.controleonline.com/sso/callback');
  assert.equal(url.searchParams.get('app'), 'MANAGER');
  assert.equal(url.searchParams.get('domain'), 'manager.controleonline.com');
  assert.equal(url.searchParams.get('state'), 'abc');
  assert.equal(url.searchParams.get('reason'), 'expired');
  assert.equal(url.searchParams.get('email'), 'ana@x.com');
  assert.equal(ssoCallbackUrl('https://a.example'), 'https://a.example/sso/callback');
});

test('callback is accepted only with the state this browser started, and only once', () => {
  const storage = memoryStorage();
  const state = new URL(startSsoLogin({ssoUrl: 'https://sso.example', origin: 'https://a.example', storage})).searchParams.get('state');
  assert.match(state, /^[0-9a-f]{32}$/);
  assert.deepEqual(readSsoCallback(`?code=c1&state=${state}`, storage), {code: 'c1'});
  assert.deepEqual(readSsoCallback(`?code=c1&state=${state}`, storage), {error: 'state_mismatch'}); // state consumed
});

test('callback without code, with an error or with a foreign state is refused', () => {
  const storage = memoryStorage();
  storage.setItem('sso.state', 'mine');
  assert.deepEqual(readSsoCallback('?code=c1&state=other', storage), {error: 'state_mismatch'});
  storage.setItem('sso.state', 'mine');
  assert.deepEqual(readSsoCallback('?state=mine', storage), {error: 'missing_code'});
  storage.setItem('sso.state', 'mine');
  assert.deepEqual(readSsoCallback('?error=access_denied&state=mine', storage), {error: 'access_denied'});
});

test('"Sair" leaves a one-shot reason for the next redirect to the SSO front', () => {
  const storage = memoryStorage();
  rememberLogoutReason('local', storage);
  assert.equal(takeLogoutReason(storage), 'logout');
  assert.equal(takeLogoutReason(storage), '');
  rememberLogoutReason('all', storage);
  assert.equal(takeLogoutReason(storage), 'logout-all');
  storage.setItem('sso.logout_reason', 'evil');
  assert.equal(takeLogoutReason(storage), '');
  assert.equal(takeLogoutReason(null), '');
  assert.doesNotThrow(() => rememberLogoutReason('all', null));
});
