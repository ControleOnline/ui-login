import {useCallback, useEffect, useRef, useState} from 'react'
import {api} from '@controleonline/ui-common/src/api'
import {normalizeConsentCompanies} from '../../utils/mcpOauthConsentCompanies'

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
    try {
      const response = await api.fetch('/oauth/authorize/companies', {
        method: 'GET',
        params: oauthParams,
      })
      if (current !== requestId.current) return
      setState({status: 'ready', companies: normalizeConsentCompanies(response)})
    } catch {
      if (current !== requestId.current) return
      setState(previous => ({...previous, status: 'error'}))
    }
  }, [enabled, oauthParams])

  useEffect(() => {
    load()
  }, [load])

  return {...state, reload: load}
}
