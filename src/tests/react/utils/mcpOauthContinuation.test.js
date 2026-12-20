import {
  buildMcpOauthConsentUrl,
  readMcpOauthParamsFromSearch,
  resolveMcpOauthParams,
  resolveMcpOauthSignInReturnUrl,
  isCompleteMcpOauthParams,
  mcpOauthRequestsWrite,
  resolveTrustedMcpTenantHost,
} from '../../../react/utils/mcpOauthContinuation'

const oauthParams = {
  response_type: 'code',
  client_id: 'signed-client-id',
  redirect_uri: 'http://localhost:4321/callback',
  state: 'opaque-state',
  code_challenge: 'a'.repeat(43),
  code_challenge_method: 'S256',
  scope: 'mcp:read',
  resource: 'https://api.example.test/mcp',
}

describe('MCP OAuth browser continuation', () => {
  it('builds the consent URL on MANAGER_APP and preserves only OAuth parameters', () => {
    const url = new URL(
      buildMcpOauthConsentUrl(
        {...oauthParams, api_key: 'must-not-be-forwarded'},
        'https://manager.example/base',
      ),
    )

    expect(url.origin).toBe('https://manager.example')
    expect(url.pathname).toBe('/mcp/oauth/consent')
    expect(url.searchParams.get('redirect_uri')).toBe(oauthParams.redirect_uri)
    expect(url.searchParams.get('resource')).toBe(oauthParams.resource)
    expect(url.searchParams.has('api_key')).toBe(false)
  })

  describe('tenant consent host from resource (ui-login#66)', () => {
    const managerApp = 'https://app.controleonline.com'
    const trust = {
      apiEntrypoint: 'https://api.controleonline.com',
      currentHost: 'erp.jaguncos.com.br',
    }
    const tenantResource = 'https://api.controleonline.com/mcp/erp.jaguncos.com.br'
    const consentOrigin = (resource, options = trust) =>
      new URL(buildMcpOauthConsentUrl({...oauthParams, resource}, managerApp, options)).origin

    it('uses the tenant domain when it is the host serving the app', () => {
      expect(consentOrigin(tenantResource)).toBe('https://erp.jaguncos.com.br')
      expect(
        resolveTrustedMcpTenantHost(tenantResource, 'app.controleonline.com', trust),
      ).toBe('erp.jaguncos.com.br')
    })

    it('keeps MANAGER_APP for an unknown tenant host (open redirect)', () => {
      expect(
        consentOrigin('https://api.controleonline.com/mcp/attacker.example'),
      ).toBe(managerApp)
    })

    it('keeps MANAGER_APP when resource is not on the configured API origin', () => {
      expect(consentOrigin('https://x.example/mcp/erp.jaguncos.com.br')).toBe(managerApp)
      expect(consentOrigin('http://api.controleonline.com/mcp/erp.jaguncos.com.br')).toBe(
        managerApp,
      )
    })

    it('keeps MANAGER_APP when API_ENTRYPOINT is not configured', () => {
      expect(consentOrigin(tenantResource, {currentHost: 'erp.jaguncos.com.br'})).toBe(
        managerApp,
      )
    })

    it('keeps MANAGER_APP when the app is served on another host', () => {
      expect(
        consentOrigin(tenantResource, {...trust, currentHost: 'app.controleonline.com'}),
      ).toBe(managerApp)
    })

    it('rejects resource paths that smuggle extra segments', () => {
      expect(
        consentOrigin('https://api.controleonline.com/mcp/erp.jaguncos.com.br/x'),
      ).toBe(managerApp)
      expect(
        consentOrigin('https://api.controleonline.com/mcp/erp.jaguncos.com.br@attacker.example'),
      ).toBe(managerApp)
    })

    it('applies the same allowlist after login (resolveMcpOauthSignInReturnUrl)', () => {
      const signInReturn = resource =>
        new URL(
          resolveMcpOauthSignInReturnUrl(
            {
              params: {
                redirectRoute: 'McpOAuthConsentPage',
                redirectParams: JSON.stringify({...oauthParams, resource}),
              },
            },
            managerApp,
            trust,
          ),
        ).origin

      expect(signInReturn(tenantResource)).toBe('https://erp.jaguncos.com.br')
      expect(signInReturn('https://api.controleonline.com/mcp/attacker.example')).toBe(
        managerApp,
      )
      expect(signInReturn('https://attacker.example/mcp/attacker.example')).toBe(managerApp)
    })
  })

  it('does not allow OAuth parameters to choose the consent origin', () => {
    const url = new URL(
      buildMcpOauthConsentUrl(
        {...oauthParams, manager_app: 'https://attacker.example'},
        'https://manager.example',
      ),
    )

    expect(url.origin).toBe('https://manager.example')
  })

  it('reads OAuth params from the browser query string', () => {
    const search = new URLSearchParams(oauthParams).toString()
    expect(readMcpOauthParamsFromSearch(`?${search}`)).toEqual(oauthParams)
    expect(isCompleteMcpOauthParams(readMcpOauthParamsFromSearch(`?${search}`))).toBe(
      true,
    )
  })

  it('fills incomplete route params from the query string', () => {
    const search = new URLSearchParams(oauthParams).toString()
    expect(resolveMcpOauthParams({}, `?${search}`)).toEqual(oauthParams)
    expect(
      resolveMcpOauthParams({client_id: 'from-route'}, `?${search}`).client_id,
    ).toBe('from-route')
  })

  it('restores the consent flow after the login page reloads', () => {
    expect(
      resolveMcpOauthSignInReturnUrl(
        {
          params: {
            redirectRoute: 'McpOAuthConsentPage',
            redirectParams: JSON.stringify(oauthParams),
          },
        },
        'https://manager.example',
      ),
    ).toContain('https://manager.example/mcp/oauth/consent?')
  })

  it('ignores unrelated sign-in redirects', () => {
    expect(
      resolveMcpOauthSignInReturnUrl(
        {redirectRoute: 'HomePage', redirectParams: JSON.stringify(oauthParams)},
        'https://manager.example',
      ),
    ).toBeNull()
  })
})

describe('MCP OAuth write scope consent', () => {
  it('detects mcp:write only when it is requested', () => {
    expect(mcpOauthRequestsWrite(oauthParams)).toBe(false)
    expect(mcpOauthRequestsWrite({...oauthParams, scope: 'mcp:read mcp:write'})).toBe(true)
    expect(mcpOauthRequestsWrite({...oauthParams, scope: 'mcp:write'})).toBe(true)
    expect(mcpOauthRequestsWrite({...oauthParams, scope: 'mcp:writer'})).toBe(false)
    expect(mcpOauthRequestsWrite({})).toBe(false)
  })
})
