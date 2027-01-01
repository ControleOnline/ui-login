// Single login (app-community#2331): with SSO_URL configured the app never shows its own login form on the
// web; it sends the person to sso.controleonline.com (the old login stays only for apps without SSO_URL,
// until the shutdown proven in app-community#2332). `reason`/`email` let the SSO front show
// "Sessão expirada" with the e-mail filled in.
import {useEffect, useMemo} from 'react';
import {Platform} from 'react-native';
import {env as APP_ENV} from '@env';
import {app_type} from '@appType';
import {readSession} from '@controleonline/ui-common/src/utils/ssoSession';
import {resolveSsoConfig, startSsoLogin, takeLogoutReason} from '../../utils/ssoLogin';

export const useSsoRedirect = () => {
  const config = useMemo(() => resolveSsoConfig(APP_ENV), []);
  const active = config.enabled && Platform.OS === 'web' && typeof window !== 'undefined';

  useEffect(() => {
    if (!active) return;
    const previous = readSession();
    // After "Sair" the SSO front shows "Você saiu" instead of entering again with the central session.
    const loggedOut = takeLogoutReason(window.sessionStorage);
    window.location.assign(
      startSsoLogin({
        ssoUrl: config.ssoUrl,
        origin: window.location.origin,
        appType: app_type,
        appDomain: window.location.host,
        reason: loggedOut || (previous?.sso?.expired ? 'expired' : undefined),
        email: previous?.sso?.expired ? previous?.email : undefined,
        storage: window.sessionStorage,
      }),
    );
  }, [active]);

  return active;
};
