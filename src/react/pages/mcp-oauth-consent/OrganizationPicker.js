import React, {useMemo, useState} from 'react'
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native'
import Icon from 'react-native-vector-icons/Feather'
import {
  allVisibleSelected,
  companyBranchKind,
  filterCompanies,
  formatCompanyDocument,
  showsCompanySearch,
  toggleAllVisible,
  toggleCompany,
} from '../../utils/mcpOauthConsentCompanies'

const CompanyText = ({company, copy, styles, suffix}) => {
  const document = formatCompanyDocument(company.document)
  const detail = [document ? copy.documentLabel(document) : '', company.alias, suffix]
    .filter(Boolean)
    .join(' · ')

  return (
    <View style={styles.companyText}>
      <Text style={styles.companyName}>{company.name}</Text>
      {detail ? <Text style={styles.companyDetail}>{detail}</Text> : null}
    </View>
  )
}

// "Matriz"/"Filial" tag on the right of each organization (prototype).
const BranchTag = ({company, copy, styles}) => {
  const kind = companyBranchKind(company.document)
  if (!kind) return null
  return (
    <View style={styles.branchTag}>
      <Text style={styles.branchTagText}>{copy[kind]}</Text>
    </View>
  )
}

/**
 * Organization list of the MCP consent (ui-login#85): one checkbox per
 * organization, a fixed item when there is only one, search and "Marcar todas"
 * from COMPANY_SEARCH_THRESHOLD organizations on.
 */
export default function OrganizationPicker({
  companies,
  selectedIds,
  onChange,
  disabled,
  copy,
  styles,
  theme,
}) {
  const [query, setQuery] = useState('')
  const searchable = showsCompanySearch(companies)
  const visible = useMemo(
    () => (searchable ? filterCompanies(companies, query) : companies),
    [companies, query, searchable],
  )

  if (companies.length === 1) {
    return (
      <View testID="mcp-consent-organizations">
        <Text style={styles.sectionTitle}>{copy.organizationTitle}</Text>
        <View style={[styles.companyRow, styles.companyRowSelected, styles.companySingle]}>
          <Icon name="check-circle" size={20} color={theme.checkboxMark} />
          <CompanyText
            company={companies[0]}
            copy={copy}
            styles={styles}
            suffix={copy.onlyOrganization}
          />
          <BranchTag company={companies[0]} copy={copy} styles={styles} />
        </View>
      </View>
    )
  }

  const selectedCount = companies.filter(company => selectedIds.includes(company.id)).length

  return (
    <View testID="mcp-consent-organizations">
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{copy.organizationsTitle}</Text>
        <Text style={styles.sectionCounter} testID="mcp-consent-counter">
          {copy.selectedCount(selectedCount, companies.length)}
        </Text>
      </View>
      <Text style={styles.sectionHint}>{copy.organizationsHint}</Text>

      {searchable ? (
        <>
          <TextInput
            accessibilityLabel={copy.searchPlaceholder}
            editable={!disabled}
            onChangeText={setQuery}
            placeholder={copy.searchPlaceholder}
            placeholderTextColor={theme.inputPlaceholderText}
            style={styles.search}
            testID="mcp-consent-search"
            value={query}
          />
          <Pressable
            accessibilityRole="button"
            disabled={disabled || visible.length === 0}
            onPress={() => onChange(toggleAllVisible(selectedIds, visible))}
            style={styles.selectAll}
            testID="mcp-consent-select-all">
            <Text style={styles.linkText}>
              {allVisibleSelected(selectedIds, visible) ? copy.clearAll : copy.selectAll}
            </Text>
          </Pressable>
        </>
      ) : null}

      <ScrollView
        nestedScrollEnabled
        scrollEnabled={searchable}
        style={[styles.companyList, searchable && styles.companyListScroll]}>
        {visible.length === 0 ? (
          <Text style={styles.emptySearch}>{copy.noSearchResult}</Text>
        ) : (
          visible.map((company, index) => {
            const checked = selectedIds.includes(company.id)
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{checked, disabled}}
                disabled={disabled}
                key={company.id}
                onPress={() => onChange(toggleCompany(selectedIds, company.id))}
                style={[
                  styles.companyRow,
                  index > 0 && styles.companyRowDivider,
                  checked && styles.companyRowSelected,
                ]}
                testID={`mcp-consent-company-${company.id}`}>
                <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                  {checked ? <Icon name="check" size={14} color={theme.checkboxMark} /> : null}
                </View>
                <CompanyText company={company} copy={copy} styles={styles} />
                <BranchTag company={company} copy={copy} styles={styles} />
              </Pressable>
            )
          })
        )}
      </ScrollView>

      <View style={styles.notice}>
        <Icon name="lock" size={13} color={theme.textSecondary} />
        <Text style={styles.noticeText}>{copy.unselectedNotice}</Text>
      </View>
    </View>
  )
}
