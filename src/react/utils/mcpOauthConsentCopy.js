// Copy for the MCP OAuth consent screen (api-platform-mcp#230).
// The translator uses the pt-BR text itself as the key and registers missing
// keys with that text, so keys must stay free of camelCase words (formatMessage
// would split them). Brand and client names are interpolated through
// `{placeholders}` instead of living inside the key.
const BRAND = 'ControleOnline'

const translateLabel = (translator, key) => {
  const translated = translator?.t?.('auth', 'label', key)
  return typeof translated === 'string' && translated.trim() ? translated : key
}

const interpolate = (text, values) =>
  text.replace(/\{(\w+)\}/g, (match, name) =>
    values[name] === undefined ? match : String(values[name]),
  )

export const MCP_OAUTH_CONSENT_KEYS = {
  eyebrow: '{brand} · Conexão MCP',
  titleWrite: 'Autorizar consultas e alterações?',
  titleRead: 'Autorizar consultas?',
  invalidRequest:
    'A solicitação de autorização está incompleta ou é inválida. Feche esta tela e inicie a conexão novamente no aplicativo MCP.',
  signInPrompt:
    'Entre na sua conta {brand} para revisar esta solicitação. Sua senha e a chave de API nunca são enviadas ao aplicativo MCP.',
  signIn: 'Entrar na conta',
  defaultRequester: 'Um aplicativo MCP',
  bodyWrite:
    '{client} solicita acesso de consulta e de escrita à sua conta. Com esta autorização ele poderá criar e alterar dados (por exemplo anúncios do Mercado Livre, pedidos e produtos) nas empresas que seu usuário pode acessar, em seu nome. Autorize somente se confiar neste aplicativo.',
  bodyRead:
    '{client} solicita acesso de consulta à sua conta. As consultas continuarão limitadas às empresas que seu usuário pode acessar. Esta autorização não permite criar, alterar ou excluir dados.',
  appLabel: 'Aplicativo',
  defaultAppName: 'Aplicativo MCP',
  callbackLabel: 'Retorno registrado',
  permissionLabel: 'Permissão solicitada',
  permissionWrite:
    'Consulta e alteração (criar/editar) de dados nas empresas que seu usuário pode acessar ({scope}).',
  permissionRead:
    'Consulta de vendas, faturas e produtos nas empresas que seu usuário pode acessar ({scope}).',
  deny: 'Não autorizar',
  approveWrite: 'Autorizar consulta e escrita',
  approveRead: 'Autorizar consulta',
  missingRedirect: 'A API não retornou o endereço seguro de retorno.',
  openInBrowser: 'Abra esta tela em um navegador para concluir a conexão.',
  failed: 'Não foi possível concluir a autorização.',
}

/**
 * Resolve every consent-screen string through the translator.
 * `translator` defaults to the app-wide `global.t` (ui-common Translate).
 */
export const resolveMcpOauthConsentCopy = (
  {requestsWrite = false, clientName = '', scope = ''} = {},
  translator = global.t,
) => {
  const values = {brand: BRAND, scope}
  const text = key =>
    interpolate(translateLabel(translator, MCP_OAUTH_CONSENT_KEYS[key]), values)
  values.client = clientName || text('defaultRequester')

  return {
    eyebrow: text('eyebrow'),
    title: text(requestsWrite ? 'titleWrite' : 'titleRead'),
    invalidRequest: text('invalidRequest'),
    signInPrompt: text('signInPrompt'),
    signIn: text('signIn'),
    body: text(requestsWrite ? 'bodyWrite' : 'bodyRead'),
    appLabel: text('appLabel'),
    appName: clientName || text('defaultAppName'),
    callbackLabel: text('callbackLabel'),
    permissionLabel: text('permissionLabel'),
    permission: text(requestsWrite ? 'permissionWrite' : 'permissionRead'),
    deny: text('deny'),
    approve: text(requestsWrite ? 'approveWrite' : 'approveRead'),
    missingRedirect: text('missingRedirect'),
    openInBrowser: text('openInBrowser'),
    failed: text('failed'),
  }
}
