/*
 * Return of the single login (app-community#2331): sso.controleonline.com sends the person back to
 * /sso/callback?code=...&state=... The page exchanges the one-time code for this app's session and goes on to
 * the app. States follow the accepted prototype (CON-1644): "Conectando…", then error with a way back to the
 * login. The code is removed from the address bar right away.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {env as APP_ENV} from '@env';
import {useStore} from '@store';
import {readSsoCallback, resolveSsoConfig, ssoCallbackUrl, startSsoLogin} from '../../utils/ssoLogin';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

// Texts are translation keys of the login store (`auth`); the pt-BR text is the key and the fallback.
const tt = (type, key) => global.t?.t?.('auth', type, key) || key;

export default function SsoCallbackPage({navigation}) {
  const authStore = useStore('auth');
  const themeStore = useStore('theme');
  const colors = themeStore?.getters?.colors || {};
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [failed, setFailed] = useState(false);
  const config = useMemo(() => resolveSsoConfig(APP_ENV), []);

  useEffect(() => {
    if (!isWeb) {
      setFailed(true);
      return;
    }
    const result = readSsoCallback(window.location.search, window.sessionStorage);
    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch {}
    if (!result.code) {
      setFailed(true);
      return;
    }
    authStore.actions
      .ssoSignIn({code: result.code, redirectUri: ssoCallbackUrl(window.location.origin), authUrl: config.authUrl})
      .then(() => navigation.reset({index: 0, routes: [{name: 'HomePage'}]}))
      .catch(() => setFailed(true));
  }, []);

  const retry = () => {
    if (!isWeb || !config.enabled) {
      navigation.reset({index: 0, routes: [{name: 'SignInPage'}]});
      return;
    }
    window.location.assign(
      startSsoLogin({ssoUrl: config.ssoUrl, origin: window.location.origin, appDomain: window.location.host, storage: window.sessionStorage}),
    );
  };

  return (
    <View style={styles.container}>
      {failed ? (
        <>
          <Text style={styles.title}>{tt('label', 'Não foi possível entrar')}</Text>
          <Text style={styles.text}>{tt('message', 'O retorno do login único expirou ou não é deste navegador.')}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={retry}>
            <Text style={styles.buttonText}>{tt('label', 'Entrar de novo')}</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={colors.buttonBackground} />
          <Text style={styles.text}>{tt('label', 'Conectando…')}</Text>
        </>
      )}
    </View>
  );
}

const createStyles = colors =>
  StyleSheet.create({
    container: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.appBackground || colors.pageBackground},
    title: {fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 8},
    text: {marginTop: 12, fontSize: 14, color: colors.textSecondary, textAlign: 'center'},
    button: {marginTop: 24, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, backgroundColor: colors.buttonBackground},
    buttonText: {fontSize: 14, fontWeight: '600', color: colors.buttonText},
  });
