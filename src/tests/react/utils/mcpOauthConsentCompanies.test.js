import {
  COMPANY_SEARCH_THRESHOLD,
  allVisibleSelected,
  buildConsentDecisionBody,
  canApproveSelection,
  companyBranchKind,
  filterCompanies,
  formatCompanyDocument,
  initialCompanySelection,
  keepOfferedSelection,
  normalizeConsentCompanies,
  showsCompanySearch,
  toggleAllVisible,
  toggleCompany,
} from '../../../react/utils/mcpOauthConsentCompanies'
import {resolveMcpOauthConsentCopy} from '../../../react/utils/mcpOauthConsentCopy'

const companies = normalizeConsentCompanies({
  companies: [
    {id: 3, name: 'Padaria Bom Grão Ltda', alias: '', document: '12345678000190'},
    {id: '9', name: 'Bom Grão Delivery', alias: 'Delivery', document: '12.345.678/0002-71'},
    {id: 12, name: 'Mercadinho Central ME', document: null},
  ],
})

describe('mcp consent organizations (ui-login#85)', () => {
  it('normalizes the API rows and drops invalid or duplicated ids', () => {
    expect(
      normalizeConsentCompanies({
        companies: [{id: 0, name: 'x'}, {id: 'abc'}, {id: 5, name: '', alias: 'Apelido'}, {id: 5, name: 'dup'}],
      }),
    ).toEqual([{id: 5, name: 'Apelido', alias: '', document: ''}])
    expect(normalizeConsentCompanies(null)).toEqual([])
    expect(companies.map(company => company.id)).toEqual([3, 9, 12])
    expect(companies[1].document).toBe('12345678000271')
  })

  it('masks CNPJ and leaves other documents untouched', () => {
    expect(formatCompanyDocument('12345678000190')).toBe('12.345.678/0001-90')
    expect(formatCompanyDocument('12345678901')).toBe('12345678901')
    expect(formatCompanyDocument('')).toBe('')
  })

  it('ticks nothing with two or more organizations and includes the single one', () => {
    expect(initialCompanySelection(companies)).toEqual([])
    expect(initialCompanySelection(companies.slice(0, 1))).toEqual([3])
    expect(initialCompanySelection([])).toEqual([])
  })

  it('blocks approval until at least one offered organization is ticked', () => {
    expect(canApproveSelection([], companies)).toBe(false)
    expect(canApproveSelection([99], companies)).toBe(false)
    expect(canApproveSelection(toggleCompany([], 9), companies)).toBe(true)
    expect(toggleCompany([9, 3], 9)).toEqual([3])
  })

  it('shows search and select-all only from the threshold on', () => {
    expect(COMPANY_SEARCH_THRESHOLD).toBe(7)
    expect(showsCompanySearch(companies)).toBe(false)
    const many = Array.from({length: 7}, (_, index) => ({id: index + 1, name: `E${index}`, alias: '', document: ''}))
    expect(showsCompanySearch(many)).toBe(true)
  })

  it('searches by name, alias or CNPJ digits', () => {
    expect(filterCompanies(companies, 'mercadinho').map(c => c.id)).toEqual([12])
    expect(filterCompanies(companies, 'delivery').map(c => c.id)).toEqual([9])
    expect(filterCompanies(companies, '345.678/0001').map(c => c.id)).toEqual([3])
    expect(filterCompanies(companies, '  ')).toBe(companies)
  })

  it('select-all toggles only the visible organizations and keeps hidden ticks', () => {
    const visible = companies.slice(0, 2)
    const all = toggleAllVisible([12], visible)
    expect(all.sort()).toEqual([12, 3, 9].sort())
    expect(allVisibleSelected(all, visible)).toBe(true)
    expect(toggleAllVisible(all, visible)).toEqual([12])
  })

  it('keeps the selection still offered after a reload', () => {
    expect(keepOfferedSelection([3, 77], companies)).toEqual([3])
  })

  it('sends company_ids on approve and never on deny', () => {
    const oauth = {client_id: 'c', state: 's'}
    expect(buildConsentDecisionBody(oauth, 'approve', [12, 3, 99], companies)).toEqual({
      client_id: 'c',
      state: 's',
      decision: 'approve',
      company_ids: [3, 12],
    })
    expect(buildConsentDecisionBody(oauth, 'deny', [3], companies)).toEqual({
      client_id: 'c',
      state: 's',
      decision: 'deny',
    })
  })

  it('pluralizes the primary action and the counter', () => {
    const copy = resolveMcpOauthConsentCopy({requestsWrite: true, callbackHost: 'claude.ai'}, null)
    expect(copy.approveCount(1)).toBe('Autorizar 1 organização')
    expect(copy.approveCount(2)).toBe('Autorizar 2 organizações')
    expect(copy.selectedCount(2, 4)).toBe('2 de 4 marcadas')
    expect(copy.documentLabel('12.345.678/0001-90')).toBe('CNPJ 12.345.678/0001-90')
    expect(copy.callbackFooter).toBe('Retorno registrado: claude.ai')
    expect(copy.badge).toBe('Consulta e alterações')
    expect(resolveMcpOauthConsentCopy({requestsWrite: false}, null).badge).toBe('Só consulta')
    expect(copy.approveOne).toBe('Autorizar')
    expect(copy.headquarters).toBe('Matriz')
    expect(copy.branch).toBe('Filial')
  })

  it('derives Matriz/Filial from the CNPJ establishment number', () => {
    expect(companyBranchKind('12345678000190')).toBe('headquarters')
    expect(companyBranchKind('12.345.678/0002-71')).toBe('branch')
    expect(companyBranchKind(companies[1].document)).toBe('branch')
    expect(companyBranchKind('123.456.789-09')).toBeNull()
    expect(companyBranchKind('')).toBeNull()
    expect(companyBranchKind(null)).toBeNull()
  })
})
