import {
  MCP_OAUTH_CONSENT_KEYS,
  resolveMcpOauthConsentCopy,
} from '../../../react/utils/mcpOauthConsentCopy'

const recordingTranslator = () => {
  const calls = []
  return {
    calls,
    t: (store, type, key) => {
      calls.push([store, type, key])
      return `T(${key})`
    },
  }
}

describe('resolveMcpOauthConsentCopy', () => {
  it('resolves every string through the auth/label translator', () => {
    const translator = recordingTranslator()
    const copy = resolveMcpOauthConsentCopy(
      {requestsWrite: true, clientName: 'Claude', scope: 'mcp:read mcp:write'},
      translator,
    )

    expect(translator.calls.every(([store, type]) => store === 'auth' && type === 'label')).toBe(true)
    expect(copy.title).toBe(`T(${MCP_OAUTH_CONSENT_KEYS.titleWrite})`)
    expect(copy.approve).toBe(`T(${MCP_OAUTH_CONSENT_KEYS.approveWrite})`)
    expect(copy.body).toBe(`T(${MCP_OAUTH_CONSENT_KEYS.bodyWrite.replace('{client}', 'Claude')})`)
  })

  it('switches title, body, permission and approve copy for read-only consent', () => {
    const copy = resolveMcpOauthConsentCopy(
      {requestsWrite: false, clientName: 'Claude', scope: 'mcp:read'},
      {t: (store, type, key) => key},
    )

    expect(copy.title).toBe('Autorizar consultas?')
    expect(copy.approve).toBe('Autorizar consulta')
    expect(copy.body.startsWith('Claude solicita acesso de consulta')).toBe(true)
    expect(copy.permission).toContain('(mcp:read)')
  })

  it('interpolates brand, client and scope after translation', () => {
    const copy = resolveMcpOauthConsentCopy(
      {requestsWrite: true, clientName: '', scope: 'mcp:read mcp:write'},
      {t: (store, type, key) => (key === MCP_OAUTH_CONSENT_KEYS.defaultRequester ? 'An MCP app' : key)},
    )

    expect(copy.eyebrow).toBe('ControleOnline · Conexão MCP')
    expect(copy.body.startsWith('An MCP app solicita acesso de consulta e de escrita')).toBe(true)
    expect(copy.permission).toContain('(mcp:read mcp:write)')
    expect(copy.appName).toBe('Aplicativo MCP')
  })

  it('falls back to the key text without a translator or with blank translations', () => {
    const withoutTranslator = resolveMcpOauthConsentCopy({requestsWrite: true}, null)
    const blank = resolveMcpOauthConsentCopy({requestsWrite: true}, {t: () => '  '})

    expect(withoutTranslator.title).toBe('Autorizar consultas e alterações?')
    expect(blank.deny).toBe('Não autorizar')
  })

  it('keeps keys free of camelCase words the translator would split', () => {
    Object.values(MCP_OAUTH_CONSENT_KEYS).forEach(key => {
      expect(key).not.toMatch(/[a-z][A-Z]/)
    })
  })
})
