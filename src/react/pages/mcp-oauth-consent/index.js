import React, {useCallback, useEffect, useMemo, useState} from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from 'react-native'
import {useStore} from '@store'
import styles from './index.styles'
import {api} from '@controleonline/ui-common/src/api'
import {env as APP_ENV} from '@env'
import {
  buildMcpOauthConsentUrl,
  mcpOauthRequestsWrite,
  resolveMcpOauthParams,
} from '../../utils/mcpOauthContinuation'
import {resolveMcpOauthConsentCopy} from '../../utils/mcpOauthConsentCopy'

const getCallbackHost = value => {
  try {
    return new URL(value).host
  } catch {
    return ''
  }
}

export default function McpOAuthConsentPage({navigation, route}) {
  const authStore = useStore('auth')
  const {isLogged, sessionChecked} = authStore.getters
  const authActions = authStore.actions
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const oauthParams = useMemo(() => {
    const search =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.search
        : ''
    return resolveMcpOauthParams(route?.params, search)
  }, [route?.params])
  const requestsWrite = mcpOauthRequestsWrite(oauthParams)
  const copy = resolveMcpOauthConsentCopy({
    requestsWrite,
    clientName: oauthParams.client_name,
    scope: oauthParams.scope,
  })
  const consentUrl = useMemo(
    () => buildMcpOauthConsentUrl(oauthParams, APP_ENV?.MANAGER_APP, {
        apiEntrypoint: APP_ENV?.API_ENTRYPOINT,
      }),
    [oauthParams],
  )

  useEffect(() => {
    if (!sessionChecked) {
      authActions.restoreSession().catch(() => authActions.logIn(null))
    }
  }, [authActions, sessionChecked])

  useEffect(() => {
    if (Platform.OS !== 'web' || !consentUrl || typeof window === 'undefined') {
      return
    }

    const expected = new URL(consentUrl)
    const current = new URL(window.location.href)
    if (
      current.origin !== expected.origin ||
      current.pathname !== expected.pathname ||
      current.search !== expected.search
    ) {
      window.location.replace(expected.toString())
    }
  }, [consentUrl])

  const signIn = useCallback(() => {
    navigation.navigate('SignInPage', {
      redirectRoute: 'McpOAuthConsentPage',
      redirectParams: JSON.stringify(oauthParams),
    })
  }, [navigation, oauthParams])

  const decide = useCallback(
    async decision => {
      if (!consentUrl || busy) return
      setBusy(true)
      setStatus('')

      try {
        const response = await api.fetch('/oauth/authorize', {
          method: 'POST',
          body: {...oauthParams, decision},
        })
        const redirectTo = response?.redirect_to

        if (typeof redirectTo !== 'string') {
          throw new Error(copy.missingRedirect)
        }

        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.location.assign(redirectTo)
          return
        }

        setStatus(copy.openInBrowser)
      } catch (error) {
        setStatus(error?.message || copy.failed)
      } finally {
        setBusy(false)
      }
    },
    [busy, consentUrl, copy, oauthParams],
  )

  const callbackHost = getCallbackHost(oauthParams.redirect_uri)

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
          <Text style={styles.title}>{copy.title}</Text>
          {!consentUrl ? (
            <Text style={styles.body}>{copy.invalidRequest}</Text>
          ) : !sessionChecked ? (
            <ActivityIndicator />
          ) : !isLogged ? (
            <>
              <Text style={styles.body}>{copy.signInPrompt}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={signIn}
                style={[styles.button, styles.approve]}>
                <Text style={styles.approveText}>{copy.signIn}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.body}>{copy.body}</Text>
              <View style={styles.detail}>
                <Text style={styles.detailLabel}>{copy.appLabel}</Text>
                <Text style={styles.detailText}>{copy.appName}</Text>
                <Text style={styles.detailLabel}>{copy.callbackLabel}</Text>
                <Text style={styles.detailText}>{callbackHost}</Text>
                <Text style={styles.detailLabel}>{copy.permissionLabel}</Text>
                <Text style={styles.detailText}>{copy.permission}</Text>
              </View>
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => decide('deny')}
                  style={[styles.button, styles.deny]}>
                  <Text style={styles.denyText}>{copy.deny}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => decide('approve')}
                  style={[styles.button, styles.approve]}>
                  {busy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.approveText}>{copy.approve}</Text>
                  )}
                </Pressable>
              </View>
            </>
          )}
          {status ? <Text style={styles.status}>{status}</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
