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
  // Organization selection (ui-login#85).
  summary: '{client} quer acessar sua conta. Escolha abaixo em quais organizações.',
  badgeWrite: 'Consulta e alterações',
  badgeRead: 'Só consulta',
  helpToggle: 'O que esta permissão permite?',
  organizationsTitle: 'Organizações',
  organizationTitle: 'Organização',
  organizationsHint: 'Marque as que o aplicativo poderá acessar.',
  selectedCount: '{selected} de {total} marcadas',
  unselectedNotice: 'As organizações não marcadas continuam sem acesso.',
  searchPlaceholder: 'Buscar por nome ou CNPJ',
  selectAll: 'Marcar todas',
  clearAll: 'Desmarcar todas',
  noSearchResult: 'Nenhuma organização encontrada para esta busca.',
  onlyOrganization: 'Acesso somente a esta organização.',
  documentLabel: 'CNPJ {document}',
  headquarters: 'Matriz',
  branch: 'Filial',
  approveOne: 'Autorizar',
  approveCountSingular: 'Autorizar {count} organização',
  approveCountPlural: 'Autorizar {count} organizações',
  selectionRequired: 'Marque pelo menos uma organização para autorizar.',
  loadingOrganizations: 'Carregando organizações…',
  loadFailedTitle: 'Não foi possível carregar suas organizações.',
  loadFailedHint: 'Verifique sua conexão e tente de novo.',
  retry: 'Tentar novamente',
  noOrganizationsTitle: 'Nenhuma organização disponível.',
  noOrganizationsHint:
    'Seu usuário não tem acesso a nenhuma organização nesta conexão. Fale com o administrador da sua empresa.',
  authorizeFailedHint:
    'Sua seleção foi mantida. Tente autorizar de novo; se continuar, inicie a conexão outra vez no aplicativo.',
  callbackFooter: 'Retorno registrado: {host}',
}

/**
 * Resolve every consent-screen string through the translator.
 * `translator` defaults to the app-wide `global.t` (ui-common Translate).
 */
export const resolveMcpOauthConsentCopy = (
  {requestsWrite = false, clientName = '', scope = '', callbackHost = ''} = {},
  translator = global.t,
) => {
  const values = {brand: BRAND, scope, host: callbackHost}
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
    summary: text('summary'),
    badge: text(requestsWrite ? 'badgeWrite' : 'badgeRead'),
    helpToggle: text('helpToggle'),
    organizationsTitle: text('organizationsTitle'),
    organizationTitle: text('organizationTitle'),
    organizationsHint: text('organizationsHint'),
    unselectedNotice: text('unselectedNotice'),
    searchPlaceholder: text('searchPlaceholder'),
    selectAll: text('selectAll'),
    clearAll: text('clearAll'),
    noSearchResult: text('noSearchResult'),
    onlyOrganization: text('onlyOrganization'),
    headquarters: text('headquarters'),
    branch: text('branch'),
    approveOne: text('approveOne'),
    selectionRequired: text('selectionRequired'),
    loadingOrganizations: text('loadingOrganizations'),
    loadFailedTitle: text('loadFailedTitle'),
    loadFailedHint: text('loadFailedHint'),
    retry: text('retry'),
    noOrganizationsTitle: text('noOrganizationsTitle'),
    noOrganizationsHint: text('noOrganizationsHint'),
    authorizeFailedHint: text('authorizeFailedHint'),
    callbackFooter: text('callbackFooter'),
    // Count-dependent strings are resolved at render time.
    selectedCount: (selected, total) =>
      interpolate(translateLabel(translator, MCP_OAUTH_CONSENT_KEYS.selectedCount), {selected, total}),
    approveCount: count =>
      interpolate(
        translateLabel(
          translator,
          MCP_OAUTH_CONSENT_KEYS[count === 1 ? 'approveCountSingular' : 'approveCountPlural'],
        ),
        {count},
      ),
    documentLabel: document =>
      interpolate(translateLabel(translator, MCP_OAUTH_CONSENT_KEYS.documentLabel), {document}),
  }
}
