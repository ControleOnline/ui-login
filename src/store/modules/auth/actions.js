import { api } from "@controleonline/ui-common/src/api";
import { createSsoClient, isSsoSession, readSession } from "@controleonline/ui-common/src/utils/ssoSession";
import { rememberLogoutReason } from "../../../react/utils/ssoLogin";
import * as types from "./mutation_types";

// Intentional logout must land on a clean SignInPage (no redirectRoute).
// CheckLogin races while still on the protected route and would otherwise
// build /sign-in-page?redirectRoute=ProfilePage and trap post-login.
let preferCleanSignIn = false;

export const consumePreferCleanSignIn = () => {
  const value = preferCleanSignIn;
  preferCleanSignIn = false;
  return value;
};

// Interface choices of this browser, not account data: they survive the logout. Without the app type
// the admin portal falls back to ADMIN on the next load.
const KEPT_ON_LOGOUT = ["app-type", "admin-app-type", "controleonline.manager-preview.mode"];

const clearStorageOnLogout = () => {
  const kept = KEPT_ON_LOGOUT.map(key => [key, localStorage.getItem(key)]);
  localStorage.clear();
  kept.forEach(([key, value]) => {
    if (value !== null && value !== undefined) localStorage.setItem(key, value);
  });
};

// Only an answer of the API rejects the session; network failures and 5xx (a deploy) do not.
const isSessionRejected = error =>
  [401, 403, 404].includes(Number(error?.status ?? error?.response?.status));

const clearStoredSession = (commit) => {
  localStorage.removeItem("session");
  commit(types.LOGIN_SET_USER, null);
  commit(types.LOGIN_SET_IS_LOGGED, false);
};

const parseStoredSession = () => {
  const sessionString = localStorage.getItem("session");
  if (!sessionString) return null;

  try {
    const session = JSON.parse(sessionString) || null;
    return session && typeof session === "object" ? session : null;
  } catch {
    localStorage.removeItem("session");
    return null;
  }
};

const normalizeStatusResponse = response =>
  response?.response?.data ?? response?.data ?? response ?? null;

const fetchPeopleStatus = peopleId => api.fetch(`people/${peopleId}`, {});


// Auth error texts are translation keys (store `auth`, type `message`), like the rest of the login:
// the pt-BR text is the key (<= 64 chars) and the fallback while the row does not exist (app-community#2331).
// Only these known keys go through the catalog; raw server messages are shown as they come.
const AUTH_ERRORS = Object.freeze({
  invalid: "Credenciais inválidas",
  disabled: "Usuário desativado",
  temporaryExpired: "Senha temporária expirada.",
  temporaryExpiredHint: "Solicite uma nova recuperação de senha.",
  ssoFailed: "Não foi possível entrar pelo login único",
});

const KNOWN_AUTH_ERRORS = Object.values(AUTH_ERRORS);

const authText = key => global.t?.t?.("auth", "message", key) || key;

const translateKnown = message =>
  KNOWN_AUTH_ERRORS.includes(message) ? authText(message) : message;

// Internal codes (sso_exchange_denied, sso_session_denied...) never reach the screen.
const isInternalCode = message => /^sso_[a-z_]+$/.test(String(message || ""));

const resolveAuthErrorMessage = (payloadOrError, fallback = AUTH_ERRORS.invalid) => {
  const fallbackText = translateKnown(fallback);
  if (!payloadOrError) return fallbackText;

  if (typeof payloadOrError === "string") {
    if (/desativado|disabled|USER_DISABLED/i.test(payloadOrError)) {
      return authText(AUTH_ERRORS.disabled);
    }
    return isInternalCode(payloadOrError) ? fallbackText : translateKnown(payloadOrError) || fallbackText;
  }

  const code = payloadOrError.code || payloadOrError?.response?.code;
  const error =
    payloadOrError.error ||
    payloadOrError.message ||
    payloadOrError?.response?.error ||
    payloadOrError?.response?.message;

  if (code === "USER_DISABLED" || /desativado|disabled/i.test(String(error || ""))) {
    return authText(AUTH_ERRORS.disabled);
  }

  if (
    code === "TEMPORARY_PASSWORD_EXPIRED" ||
    /senha tempor[aá]ria expirada/i.test(String(error || ""))
  ) {
    return `${authText(AUTH_ERRORS.temporaryExpired)} ${authText(AUTH_ERRORS.temporaryExpiredHint)}`;
  }

  if (!error || isInternalCode(error)) return fallbackText;
  return translateKnown(error);
};

export const signIn = ({ commit }, values) => {
  commit(types.LOGIN_SET_ERROR, "");
  commit(types.LOGIN_SET_ISLOADING);

  return api
    .fetch("token", { method: "POST", body: values })
    .then((data) => {
      if (!data || data.error) {
        throw new Error(resolveAuthErrorMessage(data, AUTH_ERRORS.invalid));
      }
      if (data.active !== 1 || !data.api_key) {
        throw new Error(
          data.active === 0 || data.active === false
            ? AUTH_ERRORS.disabled
            : AUTH_ERRORS.invalid
        );
      }

      logIn({ commit }, data);

      return data;
    })
    .catch((e) => {
      const message = resolveAuthErrorMessage(e, e?.message || AUTH_ERRORS.invalid);
      commit(types.LOGIN_SET_ERROR, message);
      throw new Error(message);
    })
    .finally(() => {
      commit(types.LOGIN_SET_ISLOADING, false);
    });
};

export const getUserStatus = ({ commit }, _values) => {
  if (!localStorage.getItem("session")) return;

  let session = JSON.parse(localStorage.getItem("session")) || {};

  fetchPeopleStatus(session.people).then((response) => {
    commit("SET_PEOPLE_STATUS", normalizeStatusResponse(response));
  }).catch(() => {});
};

export const restoreSession = async ({ commit }) => {
  commit(types.LOGIN_SET_SESSION_CHECKED, false);

  const session = parseStoredSession();
  // A central login session (app-community#2331) carries the central token instead of an api_key.
  const hasValidShape =
    !!session?.id &&
    !!session?.people &&
    (!!session?.api_key || isSsoSession(session)) &&
    !session?.sso?.expired &&
    (session.active === 1 || session.active === true);

  if (!hasValidShape) {
    clearStoredSession(commit);
    commit(types.LOGIN_SET_SESSION_CHECKED, true);
    return null;
  }

  try {
    await fetchPeopleStatus(session.people);
  } catch (error) {
    if (isSessionRejected(error)) {
      clearStoredSession(commit);
      commit(types.LOGIN_SET_SESSION_CHECKED, true);
      return null;
    }
  }

  commit(types.LOGIN_SET_USER, session);
  commit(types.LOGIN_SET_IS_LOGGED, true);
  commit(types.LOGIN_SET_SESSION_CHECKED, true);
  return session;
};

export const gSignIn = ({ commit }, values) => {
  commit(types.LOGIN_SET_ERROR, "");
  commit(types.LOGIN_SET_ISLOADING, true);

  return api
    .fetch("oauth/google/return", { method: "POST", params: values })
    .then((response) => {
      const user =
        response?.response?.data ?? response?.data ?? response ?? null;

      if (response?.response?.success === false) {
        throw new Error(
          resolveAuthErrorMessage(response.response, AUTH_ERRORS.invalid)
        );
      }

      if (!user || user.error) {
        throw new Error(resolveAuthErrorMessage(user, AUTH_ERRORS.invalid));
      }

      if ((user.active !== 1 && user.active !== true) || !user.api_key) {
        throw new Error(
          user.active === 0 || user.active === false
            ? AUTH_ERRORS.disabled
            : AUTH_ERRORS.invalid
        );
      }

      logIn({ commit }, user);
      return user;
    })
    .catch((e) => {
      const message = resolveAuthErrorMessage(e, e?.message || AUTH_ERRORS.invalid);
      commit(types.LOGIN_SET_ERROR, message);
      throw new Error(message);
    })
    .finally(() => {
      commit(types.LOGIN_SET_ISLOADING, false);
    });
};

export const dSignIn = ({ commit }, values) => {
  commit(types.LOGIN_SET_ERROR, "");
  commit(types.LOGIN_SET_ISLOADING, true);

  return api
    .fetch("oauth/discord/return", { method: "POST", params: values })
    .then((response) => {
      const user =
        response?.response?.data ?? response?.data ?? response ?? null;

      if (response?.response?.success === false) {
        throw new Error(
          resolveAuthErrorMessage(response.response, AUTH_ERRORS.invalid)
        );
      }

      if (!user || user.error) {
        throw new Error(resolveAuthErrorMessage(user, AUTH_ERRORS.invalid));
      }

      if ((user.active !== 1 && user.active !== true) || !user.api_key) {
        throw new Error(
          user.active === 0 || user.active === false
            ? AUTH_ERRORS.disabled
            : AUTH_ERRORS.invalid
        );
      }

      logIn({ commit }, user);
      return user;
    })
    .catch((e) => {
      const message = resolveAuthErrorMessage(e, e?.message || AUTH_ERRORS.invalid);
      commit(types.LOGIN_SET_ERROR, message);
      throw new Error(message);
    })
    .finally(() => {
      commit(types.LOGIN_SET_ISLOADING, false);
    });
};

export const signUp = ({ commit }, values) => {
  commit(types.LOGIN_SET_ERROR, "");
  commit(types.LOGIN_SET_ISLOADING);

  return api
    .fetch("create-account", { method: "POST", body: values })
    .then((response) => {
      commit(types.LOGIN_SET_ISLOADING, false);
      return response;
    })
    .then((data) => {
      if (data.response) {
        const sessionData = data.response?.data ?? null;

        if (data.response.success === true && sessionData) {
          logIn({ commit }, sessionData);
        }

        return data.response;
      }

      return data;
    })
    .finally(() => {
      commit(types.LOGIN_SET_ISLOADING, false);
    });
};

export const logIn = ({ commit }, user = null) => {
  preferCleanSignIn = false;
  localStorage.setItem("session", JSON.stringify(user));
  commit(types.LOGIN_SET_USER, user);
  commit(types.LOGIN_SET_IS_LOGGED, user?.active ? true : false);
  commit(types.LOGIN_SET_SESSION_CHECKED, true);
};

// SSO callback (app-community#2331): one-time code -> central token -> tenant session (GET /sso/session).
// The temporary session lets api.fetch send the new token as API-TOKEN; any failure leaves no session behind.
export const ssoSignIn = async ({ commit }, { code, redirectUri, authUrl }) => {
  commit(types.LOGIN_SET_ERROR, "");
  commit(types.LOGIN_SET_ISLOADING, true);
  try {
    const answer = await createSsoClient({ authUrl }).exchange(code, redirectUri);
    if (!answer.ok) throw new Error("sso_exchange_denied");
    const sso = {
      refresh_token: answer.data.refresh_token,
      tenant: answer.data.tenant,
      company: answer.data.company?.company_id ?? null,
      auth_url: authUrl,
      app_domain: null,
      api_domain: null,
      expired: false,
    };
    localStorage.setItem("session", JSON.stringify({ token: answer.data.token, sso }));
    const session = normalizeStatusResponse(await api.fetch("sso/session", { method: "GET" }));
    if (!session?.id || !session?.people || !(session.active === 1 || session.active === true)) {
      throw new Error(session?.active === 0 ? AUTH_ERRORS.disabled : "sso_session_denied");
    }
    const user = { ...session, token: answer.data.token, sso };
    logIn({ commit }, user);
    return user;
  } catch (e) {
    localStorage.removeItem("session");
    const message = resolveAuthErrorMessage(e, AUTH_ERRORS.ssoFailed);
    commit(types.LOGIN_SET_ERROR, message);
    throw new Error(message);
  } finally {
    commit(types.LOGIN_SET_ISLOADING, false);
  }
};

// "Sair" of the prototype: scope `local` = only this app (default), `all` = every app (central logout).
// The central call is best effort: the local session is always cleared.
export const ssoLogOut = async (context, { scope = "local" } = {}) => {
  const session = readSession();
  if (isSsoSession(session)) {
    try {
      await createSsoClient({ authUrl: session.sso.auth_url }).logout(session.sso.refresh_token, scope === "all" ? "all" : "local");
    } catch {
      // offline: the refresh token stays revocable by the central logout of another app
    }
  }
  // One-shot hint for the redirect to the SSO front: "Você saiu do app" / "Você saiu de todos os apps"
  // instead of entering again with the central session that is still alive (local scope).
  rememberLogoutReason(scope, globalThis.sessionStorage);
  logOut(context);
};

export const isLogged = ({ state }) => {
  let user = getLoggedUser({ state });
  return user?.active ? true : false;
};

export const getLoggedUser = ({ state }) => {
  return state?.user;
};

export const logOut = ({ commit }) => {
  preferCleanSignIn = true;

  let clearManagerPushTokenPromise = null;

  if (typeof global.clearManagerPushTokenOnLogout === 'function') {
    try {
      clearManagerPushTokenPromise = global.clearManagerPushTokenOnLogout();
    } catch (error) {
      console.warn('Failed to clear manager push token on logout', error);
    }
  }

  commit(types.LOGIN_SET_USER, null);
  commit(types.LOGIN_SET_IS_LOGGED, false);
  commit(types.LOGIN_SET_SESSION_CHECKED, true);

  if (clearManagerPushTokenPromise?.finally) {
    const loggedOutSession = localStorage.getItem("session");
    clearManagerPushTokenPromise.finally(() => {
      // Someone may have signed in again meanwhile: never wipe the new session.
      if (localStorage.getItem("session") === loggedOutSession) clearStorageOnLogout();
    });
    return;
  }

  clearStorageOnLogout();
};

export const setIndexRoute = ({ commit }, indexRoute) => {
  commit(types.LOGIN_SET_INDEX_ROUTE, indexRoute);
};
