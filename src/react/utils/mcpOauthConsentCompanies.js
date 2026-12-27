// Organization selection rules for the MCP OAuth consent (ui-login#85,
// item 2 of api-platform-mcp#284). Pure functions so the rules are unit tested
// without React Native.

// Search and "select all" only show up from this many organizations on.
export const COMPANY_SEARCH_THRESHOLD = 7

const onlyDigits = value => String(value ?? '').replace(/\D/g, '')

const toId = value => {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

/**
 * Normalize the `GET /oauth/authorize/companies` payload. Invalid rows are
 * dropped; duplicated ids keep the first row.
 */
export const normalizeConsentCompanies = payload => {
  const rows = Array.isArray(payload?.companies) ? payload.companies : []
  const seen = new Set()

  return rows.reduce((companies, row) => {
    const id = toId(row?.id)
    if (id === null || seen.has(id)) return companies
    seen.add(id)
    const name = String(row?.name || '').trim()
    const alias = String(row?.alias || '').trim()
    // The alias stands in for an empty name; never repeat it as a subtitle.
    const displayName = name || alias || `#${id}`
    companies.push({
      id,
      name: displayName,
      alias: alias && alias !== displayName ? alias : '',
      document: onlyDigits(row?.document),
    })
    return companies
  }, [])
}

/** Mask a CNPJ (14 digits); other documents are returned as they are. */
export const formatCompanyDocument = document => {
  const digits = onlyDigits(document)
  if (digits.length !== 14) return digits
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}

/**
 * Matriz/Filial from the CNPJ itself: digits 9-12 are the establishment number
 * and "0001" is the headquarters. The consent API (api-platform-users#108) only
 * sends the document, so no extra field is needed. Non-CNPJ documents → null.
 */
export const companyBranchKind = document => {
  const digits = onlyDigits(document)
  if (digits.length !== 14) return null
  return digits.slice(8, 12) === '0001' ? 'headquarters' : 'branch'
}

/**
 * With a single organization it is the fixed, already included item; with two
 * or more nothing comes ticked (the user must choose).
 */
export const initialCompanySelection = companies =>
  companies.length === 1 ? [companies[0].id] : []

export const toggleCompany = (selectedIds, id) =>
  selectedIds.includes(id)
    ? selectedIds.filter(selected => selected !== id)
    : [...selectedIds, id]

/** Keep only ids still offered by the API (e.g. after "Tentar novamente"). */
export const keepOfferedSelection = (selectedIds, companies) => {
  const offered = new Set(companies.map(company => company.id))
  return selectedIds.filter(id => offered.has(id))
}

export const filterCompanies = (companies, query) => {
  const text = String(query || '').trim().toLocaleLowerCase('pt-BR')
  if (!text) return companies
  const digits = onlyDigits(text)

  return companies.filter(company => {
    const label = `${company.name} ${company.alias}`.toLocaleLowerCase('pt-BR')
    return label.includes(text) || (digits.length > 0 && company.document.includes(digits))
  })
}

export const showsCompanySearch = companies =>
  companies.length >= COMPANY_SEARCH_THRESHOLD

/**
 * "Marcar todas" ticks every visible (filtered) organization; when all of them
 * are already ticked it unticks them. Hidden selections are preserved.
 */
export const toggleAllVisible = (selectedIds, visibleCompanies) => {
  const visibleIds = visibleCompanies.map(company => company.id)
  const allTicked = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id))
  if (allTicked) return selectedIds.filter(id => !visibleIds.includes(id))
  return [...selectedIds, ...visibleIds.filter(id => !selectedIds.includes(id))]
}

export const allVisibleSelected = (selectedIds, visibleCompanies) =>
  visibleCompanies.length > 0 &&
  visibleCompanies.every(company => selectedIds.includes(company.id))

/**
 * Body of `POST /oauth/authorize`. Approve sends the ticked `company_ids`
 * (in list order); deny never sends ids.
 */
export const buildConsentDecisionBody = (oauthParams, decision, selectedIds = [], companies = []) => {
  const body = {...oauthParams, decision}
  if (decision !== 'approve') return body
  const selected = new Set(selectedIds)
  body.company_ids = companies.filter(company => selected.has(company.id)).map(company => company.id)
  return body
}

export const canApproveSelection = (selectedIds, companies) =>
  keepOfferedSelection(selectedIds, companies).length > 0
