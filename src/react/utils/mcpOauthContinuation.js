const OAUTH_QUERY_KEYS = [
  'response_type',
  'client_id',
  'client_name',
  'redirect_uri',
  'state',
  'code_challenge',
  'code_challenge_method',
  'scope',
  'resource',
]

const firstString = value => {
  if (Array.isArray(value)) return firstString(value[0])
  return typeof value === 'string' ? value.trim() : ''
}

export const normalizeMcpOauthParams = params =>
  OAUTH_QUERY_KEYS.reduce((normalized, key) => {
    const value = firstString(params?.[key])
    if (value) normalized[key] = value
    return normalized
  }, {})

/**
 * Read OAuth query keys from a URL search string (e.g. window.location.search).
 * React Navigation web often does not map query string into route.params.
 */
export const readMcpOauthParamsFromSearch = search => {
  if (typeof search !== 'string' || search === '') {
    return {}
  }

  try {
    const query = search.startsWith('?') ? search.slice(1) : search
    const sp = new URLSearchParams(query)
    const params = {}
    OAUTH_QUERY_KEYS.forEach(key => {
      const value = firstString(sp.get(key))
      if (value) params[key] = value
    })
    return params
  } catch {
    return {}
  }
}

/**
 * Prefer route params; fill missing OAuth keys from the browser query string.
 */
export const resolveMcpOauthParams = (routeParams, locationSearch = '') => {
  const fromRoute = normalizeMcpOauthParams(routeParams)
  const fromSearch = readMcpOauthParamsFromSearch(locationSearch)
  return normalizeMcpOauthParams({...fromSearch, ...fromRoute})
}

export const isCompleteMcpOauthParams = params => {
  const oauthParams = normalizeMcpOauthParams(params)
  return (
    oauthParams.response_type === 'code' &&
    Boolean(oauthParams.client_id) &&
    Boolean(oauthParams.redirect_uri) &&
    Boolean(oauthParams.state) &&
    Boolean(oauthParams.code_challenge) &&
    oauthParams.code_challenge_method === 'S256' &&
    Boolean(oauthParams.scope)
  )
}

const currentWebHost = () =>
  typeof window !== 'undefined' && typeof window.location?.host === 'string'
    ? window.location.host.toLowerCase()
    : ''

const originOf = value => {
  try {
    return new URL(String(value || '')).origin
  } catch {
    return ''
  }
}

/**
 * Tenant host requested by the MCP resource (`<API_ENTRYPOINT>/mcp/<domain>`).
 *
 * `resource` is controlled by the OAuth client, so it must never choose an
 * arbitrary consent origin (open redirect / fake consent screen, ui-login#66).
 * The tenant is only trusted when:
 *  - the resource origin is the configured API origin (API_ENTRYPOINT); and
 *  - the tenant is the host currently serving this app (a domain the platform
 *    already resolved for this tenant) or the MANAGER_APP host itself.
 * Anything else returns '' and the caller keeps MANAGER_APP.
 */
export const resolveTrustedMcpTenantHost = (
  resource,
  managerHost,
  {apiEntrypoint, currentHost = currentWebHost()} = {},
) => {
  let resourceUrl
  try {
    resourceUrl = new URL(String(resource || ''))
  } catch {
    return ''
  }

  const apiOrigin = originOf(apiEntrypoint)
  if (!apiOrigin || resourceUrl.origin !== apiOrigin) return ''

  const tenant = resourceUrl.pathname
    .match(/^\/mcp\/([a-z0-9.-]+)$/i)?.[1]
    ?.toLowerCase()
  if (!tenant) return ''

  const allowed = [currentHost, managerHost]
    .map(host => String(host || '').toLowerCase())
    .filter(Boolean)
  return allowed.includes(tenant) ? tenant : ''
}

export const buildMcpOauthConsentUrl = (params, managerApp, trust = {}) => {
  let managerUrl
  try {
    managerUrl = new URL(String(managerApp || ''))
  } catch {
    return null
  }

  const tenant = resolveTrustedMcpTenantHost(
    normalizeMcpOauthParams(params).resource,
    managerUrl.host,
    trust,
  )
  if (tenant) managerUrl.host = tenant

  if (!['https:', 'http:'].includes(managerUrl.protocol) || !managerUrl.host) {
    return null
  }

  managerUrl.pathname = '/mcp/oauth/consent'
  managerUrl.search = ''
  managerUrl.hash = ''

  const oauthParams = normalizeMcpOauthParams(params)
  if (!isCompleteMcpOauthParams(oauthParams)) {
    return null
  }

  Object.entries(oauthParams).forEach(([key, value]) =>
    managerUrl.searchParams.set(key, value),
  )

  return managerUrl.toString()
}

export const resolveMcpOauthSignInReturnUrl = (route, managerApp, trust = {}) => {
  const routeParams = route?.params || route
  if (routeParams?.redirectRoute !== 'McpOAuthConsentPage') return null

  let params = routeParams.redirectParams
  if (typeof params === 'string') {
    try {
      params = JSON.parse(params)
    } catch {
      return null
    }
  }

  return buildMcpOauthConsentUrl(params, managerApp, trust)
}

/**
 * True when the MCP client asks for write access (mcp:write). The consent
 * screen must then say clearly that data can be created/changed
 * (api-platform-mcp#230).
 */
export const mcpOauthRequestsWrite = params =>
  normalizeMcpOauthParams(params)
    .scope?.split(/\s+/)
    .includes('mcp:write') === true
