import {useCallback, useEffect, useRef, useState} from 'react'
import {api} from '@controleonline/ui-common/src/api'
import {normalizeConsentCompanies} from '../../utils/mcpOauthConsentCompanies'

/**
 * Organizations the user may grant on the MCP consent (ui-login#85). The API
 * already limits them to the user's direct links and, on a tenant resource,
 * to the tenant company.
 *
 * The list is requested only when the auth store reports a logged session with
 * a token (`sessionToken`), and again whenever that token changes. A 401 means
 * the session is not usable yet: the screen keeps waiting for the login state
 * instead of retrying on a timer or showing an error.
 *
 * status: 'idle' (not logged / invalid request) | 'loading' | 'waiting' | 'ready' | 'error'
 */
export default function useConsentCompanies({enabled, sessionToken, oauthParams}) {
  const [state, setState] = useState({status: 'idle', companies: []})
  const requestId = useRef(0)

  const load = useCallback(async () => {
    if (!enabled || !sessionToken) {
      setState({status: enabled ? 'waiting' : 'idle', companies: []})
      return
    }

    const current = ++requestId.current
    setState(previous => ({...previous, status: 'loading'}))
    try {
      const response = await api.fetch('/oauth/authorize/companies', {
        method: 'GET',
        params: oauthParams,
      })
      if (current !== requestId.current) return
      setState({status: 'ready', companies: normalizeConsentCompanies(response)})
    } catch (error) {
      if (current !== requestId.current) return
      const status = Number(error?.status || error?.code || 0)
      setState(previous => ({...previous, status: status === 401 ? 'waiting' : 'error'}))
    }
  }, [enabled, sessionToken, oauthParams])

  useEffect(() => {
    load()
  }, [load])

  return {...state, reload: load}
}
