import React, {useCallback, useEffect, useMemo, useState} from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import {useStore} from '@store'
import {createConsentStyles, resolveConsentTheme} from './index.styles'
import {api} from '@controleonline/ui-common/src/api'
import {env as APP_ENV} from '@env'
import {
  buildMcpOauthConsentUrl,
  mcpOauthRequestsWrite,
  resolveMcpOauthParams,
} from '../../utils/mcpOauthContinuation'
import {resolveMcpOauthConsentCopy} from '../../utils/mcpOauthConsentCopy'
import {
  buildConsentDecisionBody,
  canApproveSelection,
  initialCompanySelection,
  keepOfferedSelection,
} from '../../utils/mcpOauthConsentCompanies'
import useConsentCompanies from './useConsentCompanies'
import OrganizationPicker from './OrganizationPicker'
import {
  AppSummary,
  ConsentActions,
  ErrorAlert,
  NoOrganizations,
  OrganizationsSkeleton,
} from './ConsentParts'

const COMPACT_WIDTH = 600

const getCallbackHost = value => {
  try {
    return new URL(value).host
  } catch {
    return ''
  }
}

export default function McpOAuthConsentPage({navigation, route}) {
  const authStore = useStore('auth')
  const themeStore = useStore('theme')
  const {isLogged, sessionChecked} = authStore.getters
  const authActions = authStore.actions
  const themeColors = themeStore?.getters?.colors
  const {width} = useWindowDimensions()
  const compact = width < COMPACT_WIDTH
  const theme = useMemo(() => resolveConsentTheme(themeColors), [themeColors])
  const styles = useMemo(() => createConsentStyles(theme, {compact}), [theme, compact])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [authorizeFailed, setAuthorizeFailed] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const oauthParams = useMemo(() => {
    const search =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.search
        : ''
    return resolveMcpOauthParams(route?.params, search)
  }, [route?.params])
  const callbackHost = getCallbackHost(oauthParams.redirect_uri)
  const copy = resolveMcpOauthConsentCopy({
    requestsWrite: mcpOauthRequestsWrite(oauthParams),
    clientName: oauthParams.client_name,
    scope: oauthParams.scope,
    callbackHost,
  })
  const consentUrl = useMemo(
    () => buildMcpOauthConsentUrl(oauthParams, APP_ENV?.MANAGER_APP, {
        apiEntrypoint: APP_ENV?.API_ENTRYPOINT,
      }),
    [oauthParams],
  )
  const sessionUser = authStore.getters.user
  const sessionToken = sessionUser?.token || sessionUser?.api_key || ''
  const companiesState = useConsentCompanies({
    enabled: Boolean(consentUrl && sessionChecked && isLogged),
    sessionToken,
    oauthParams,
  })
  const {companies} = companiesState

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

  // A fresh list keeps what is still offered; a single organization is always included.
  useEffect(() => {
    if (companiesState.status !== 'ready') return
    setSelectedIds(previous => {
      const kept = keepOfferedSelection(previous, companies)
      return kept.length > 0 ? kept : initialCompanySelection(companies)
    })
  }, [companies, companiesState.status])

  const signIn = useCallback(() => {
    navigation.navigate('SignInPage', {
      redirectRoute: 'McpOAuthConsentPage',
      redirectParams: JSON.stringify(oauthParams),
    })
  }, [navigation, oauthParams])

  const decide = useCallback(
    async decision => {
      if (!consentUrl || busy) return
      if (decision === 'approve' && !canApproveSelection(selectedIds, companies)) return
      setBusy(true)
      setStatus('')
      setAuthorizeFailed(false)

      try {
        const response = await api.fetch('/oauth/authorize', {
          method: 'POST',
          body: buildConsentDecisionBody(oauthParams, decision, selectedIds, companies),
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
      } catch {
        // The selection is kept so the user can simply try again.
        setAuthorizeFailed(true)
      } finally {
        setBusy(false)
      }
    },
    [busy, companies, consentUrl, copy, oauthParams, selectedIds],
  )

  const selectedCount = keepOfferedSelection(selectedIds, companies).length
  const ready = companiesState.status === 'ready'
  const hasCompanies = ready && companies.length > 0

  const renderOrganizations = () => {
    if (companiesState.status === 'error') {
      return (
        <ErrorAlert
          actionLabel={copy.retry}
          onAction={companiesState.reload}
          styles={styles}
          testID="mcp-consent-load-error"
          text={copy.loadFailedHint}
          theme={theme}
          title={copy.loadFailedTitle}
        />
      )
    }
    if (!ready) return <OrganizationsSkeleton copy={copy} styles={styles} />
    if (!hasCompanies) return <NoOrganizations copy={copy} styles={styles} theme={theme} />

    return (
      <OrganizationPicker
        companies={companies}
        copy={copy}
        disabled={busy}
        onChange={setSelectedIds}
        selectedIds={selectedIds}
        styles={styles}
        theme={theme}
      />
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.card} testID="mcp-consent-card">
          <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
          <Text style={styles.title}>{copy.title}</Text>
          {!consentUrl ? (
            <Text style={styles.body}>{copy.invalidRequest}</Text>
          ) : !sessionChecked ? (
            <ActivityIndicator color={theme.linkText} />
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
              <Text style={styles.body}>{copy.summary}</Text>
              <AppSummary callbackHost={callbackHost} copy={copy} styles={styles} theme={theme} />
              {authorizeFailed ? (
                <ErrorAlert
                  styles={styles}
                  testID="mcp-consent-authorize-error"
                  text={copy.authorizeFailedHint}
                  theme={theme}
                  title={copy.failed}
                />
              ) : null}
              {renderOrganizations()}
              <ConsentActions
                approveDisabled={selectedCount === 0}
                approveLabel={
                  // Plain "Autorizar" with one organization or nothing ticked yet.
                  companies.length === 1 || selectedCount === 0
                    ? copy.approveOne
                    : copy.approveCount(selectedCount)
                }
                busy={busy}
                copy={copy}
                onApprove={() => decide('approve')}
                onDeny={() => decide('deny')}
                showApprove={hasCompanies}
                styles={styles}
                theme={theme}
              />
            </>
          )}
          {status ? <Text style={styles.status}>{status}</Text> : null}
        </View>
        {callbackHost ? <Text style={styles.footer}>{copy.callbackFooter}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  )
}
