import {useCallback, useEffect, useRef, useState} from 'react'
import {api} from '@controleonline/ui-common/src/api'
import {normalizeConsentCompanies} from '../../utils/mcpOauthConsentCompanies'

const RETRY_DELAYS_MS = [800, 2000]
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Organizations the user may grant on the MCP consent (ui-login#85). The API
 * already limits them to the user's direct links and, on a tenant resource,
 * to the tenant company.
 *
 * status: 'idle' (not logged / invalid request) | 'loading' | 'ready' | 'error'
 */
export default function useConsentCompanies({enabled, oauthParams}) {
  const [state, setState] = useState({status: 'idle', companies: []})
  const requestId = useRef(0)

  const load = useCallback(async () => {
    if (!enabled) {
      setState({status: 'idle', companies: []})
      return
    }

    const current = ++requestId.current
    setState(previous => ({...previous, status: 'loading'}))
    // The first call can leave before the session token is refreshed and get a 401
    // (api-community#1144): try again by itself before showing the error.
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length + 1; attempt++) {
      try {
        const response = await api.fetch('/oauth/authorize/companies', {
          method: 'GET',
          params: oauthParams,
        })
        if (current !== requestId.current) return
        setState({status: 'ready', companies: normalizeConsentCompanies(response)})
        return
      } catch (error) {
        if (current !== requestId.current) return
        const status = Number(error?.status || error?.code || 0)
        const retryable = status === 0 || status === 401 || status >= 500
        if (!retryable || attempt >= RETRY_DELAYS_MS.length) {
          setState(previous => ({...previous, status: 'error'}))
          return
        }
        await wait(RETRY_DELAYS_MS[attempt])
        if (current !== requestId.current) return
      }
    }
  }, [enabled, oauthParams])

  useEffect(() => {
    load()
  }, [load])

  return {...state, reload: load}
}
