import {StyleSheet} from 'react-native'

// Colors come only from the theme store (Manual de marca, ui-login#85): each
// role falls back to another theme token, never to a fixed hex value.
const pick = (colors, ...keys) => {
  for (const key of keys) {
    if (colors?.[key] !== undefined && colors?.[key] !== null && colors?.[key] !== '') {
      return colors[key]
    }
  }
  return undefined
}

export const resolveConsentTheme = (colors = {}) => {
  const buttonBackground = pick(colors, 'buttonBackground', 'primary')
  const buttonText = pick(colors, 'buttonText', 'textInverse')
  const textPrimary = pick(colors, 'textPrimary', 'text')
  const textSecondary = pick(colors, 'textSecondary', 'textMuted', 'text')
  const border = pick(colors, 'cardBorder', 'inputBorder', 'dividerBackground')

  return {
    pageBackground: pick(colors, 'pageBackground', 'background'),
    surface: pick(colors, 'surface', 'cardBg', 'modalBackground'),
    // Never containerTransparentBackground: it is fully transparent on dev, which
    // left the app avatar and the skeleton without a tile (QA, ui-login#85).
    surfaceSoft: pick(colors, 'cardBgSoft', 'badgeBackground', 'menuActiveBackground', 'inputBackground'),
    border,
    textPrimary,
    textSecondary,
    linkText: pick(colors, 'linkText', 'primary', 'buttonBackground'),
    buttonBackground,
    buttonText,
    buttonBackgroundSecondary: pick(colors, 'buttonBackgroundSecondary', 'surface'),
    buttonBorderSecondary: pick(colors, 'buttonBorderSecondary', 'cardBorder', 'inputBorder'),
    buttonTextSecondary: pick(colors, 'buttonTextSecondary', 'textPrimary', 'text'),
    buttonDisabledOpacity: Number(pick(colors, 'buttonDisabledOpacity')) || 0.5,
    selectedRowBackground: pick(colors, 'menuActiveBackground', 'cardBgSoft', 'inputBackground'),
    // Checked box = primary button pair (buttonBackground + buttonText), which
    // the theme keeps at AA contrast; the border uses the mark color so the box
    // still stands out over the selected row background.
    checkboxSelected: buttonBackground,
    checkboxMark: buttonText,
    checkboxBorder: pick(colors, 'inputBorder', 'cardBorder'),
    badgeBackground: pick(colors, 'menuActiveBackground', 'cardBgSoft', 'inputBackground'),
    badgeText: pick(colors, 'menuActiveText', 'textPrimary', 'text'),
    errorBackground: pick(colors, 'inputErrorBackground', 'error'),
    errorBorder: pick(colors, 'inputErrorBorder', 'error'),
    errorText: pick(colors, 'inputErrorText', 'error'),
    inputBackground: pick(colors, 'inputBackground', 'surface'),
    inputBorder: pick(colors, 'inputBorder', 'cardBorder'),
    inputText: pick(colors, 'inputText', 'textPrimary', 'text'),
    inputPlaceholderText: pick(colors, 'inputPlaceholderText', 'textSecondary'),
  }
}

export const createConsentStyles = (theme = resolveConsentTheme(), {compact = false} = {}) =>
  StyleSheet.create({
    safeArea: {backgroundColor: theme.pageBackground, flex: 1},
    page: {
      alignItems: 'center',
      flexGrow: 1,
      justifyContent: 'center',
      padding: compact ? 16 : 24,
    },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: 16,
      borderWidth: 1,
      maxWidth: 560,
      padding: compact ? 16 : 28,
      width: '100%',
    },
    eyebrow: {color: theme.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 12},
    title: {color: theme.textPrimary, fontSize: compact ? 22 : 24, fontWeight: '700', marginBottom: 8},
    body: {color: theme.textSecondary, fontSize: 15, lineHeight: 22, marginBottom: 16},
    appCard: {
      borderColor: theme.border,
      borderRadius: 12,
      borderWidth: 1,
      marginBottom: 20,
      padding: 16,
    },
    appHeader: {alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: 8},
    appAvatar: {
      alignItems: 'center',
      backgroundColor: theme.badgeBackground,
      borderRadius: 8,
      height: 36,
      justifyContent: 'center',
      width: 36,
    },
    appAvatarText: {color: theme.badgeText, fontWeight: '700'},
    appInfo: {flex: 1, minWidth: 120},
    appName: {color: theme.textPrimary, fontSize: 17, fontWeight: '700'},
    appHost: {color: theme.textSecondary, fontSize: 14, marginTop: 4},
    badge: {
      backgroundColor: theme.badgeBackground,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    badgeText: {color: theme.badgeText, fontSize: 13, fontWeight: '700'},
    helpToggle: {alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 12},
    linkText: {color: theme.linkText, fontSize: 14, fontWeight: '700'},
    helpBody: {color: theme.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 8},
    sectionHeader: {alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between'},
    sectionTitle: {color: theme.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 4},
    sectionCounter: {color: theme.textSecondary, fontSize: 13},
    sectionHint: {color: theme.textSecondary, fontSize: 13, marginBottom: 12},
    search: {
      backgroundColor: theme.inputBackground,
      borderColor: theme.inputBorder,
      borderRadius: 8,
      borderWidth: 1,
      color: theme.inputText,
      fontSize: 15,
      minHeight: 44,
      paddingHorizontal: 12,
    },
    selectAll: {alignSelf: 'flex-end', paddingVertical: 12},
    companyList: {borderColor: theme.border, borderRadius: 10, borderWidth: 1, overflow: 'hidden'},
    companyListScroll: {maxHeight: 300},
    companyRow: {alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 56, padding: 12},
    companyRowDivider: {borderTopColor: theme.border, borderTopWidth: 1},
    companyRowSelected: {backgroundColor: theme.selectedRowBackground},
    companySingle: {borderColor: theme.border, borderRadius: 10, borderWidth: 1},
    checkbox: {
      alignItems: 'center',
      borderColor: theme.checkboxBorder,
      borderRadius: 4,
      borderWidth: 1.5,
      height: 20,
      justifyContent: 'center',
      width: 20,
    },
    checkboxChecked: {backgroundColor: theme.checkboxSelected, borderColor: theme.checkboxMark},
    companyText: {flex: 1},
    branchTag: {
      backgroundColor: theme.badgeBackground,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    branchTagText: {color: theme.badgeText, fontSize: 12, fontWeight: '700'},
    companyName: {color: theme.textPrimary, fontSize: 15, fontWeight: '700'},
    companyDetail: {color: theme.textSecondary, fontSize: 13, marginTop: 2},
    emptySearch: {color: theme.textSecondary, fontSize: 14, padding: 16},
    notice: {alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 10},
    noticeText: {color: theme.textSecondary, fontSize: 13, flex: 1},
    alert: {
      backgroundColor: theme.errorBackground,
      borderColor: theme.errorBorder,
      borderRadius: 10,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
      padding: 14,
    },
    alertBody: {flex: 1},
    alertTitle: {color: theme.errorText, fontSize: 15, fontWeight: '700'},
    alertText: {color: theme.textPrimary, fontSize: 14, lineHeight: 20, marginTop: 2},
    alertAction: {marginTop: 8},
    skeleton: {backgroundColor: theme.surfaceSoft, borderRadius: 8, height: 56, marginBottom: 8},
    empty: {alignItems: 'center', gap: 6, paddingVertical: 16},
    emptyTitle: {color: theme.textPrimary, fontSize: 15, fontWeight: '700', textAlign: 'center'},
    emptyText: {color: theme.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center'},
    actions: {
      flexDirection: compact ? 'column-reverse' : 'row',
      gap: 12,
      justifyContent: 'flex-end',
      marginTop: 20,
    },
    button: {
      alignItems: 'center',
      borderRadius: 10,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: 20,
    },
    approve: {backgroundColor: theme.buttonBackground},
    deny: {
      backgroundColor: theme.buttonBackgroundSecondary,
      borderColor: theme.buttonBorderSecondary,
      borderWidth: 1,
    },
    disabled: {opacity: theme.buttonDisabledOpacity},
    approveText: {color: theme.buttonText, fontSize: 15, fontWeight: '700'},
    denyText: {color: theme.buttonTextSecondary, fontSize: 15, fontWeight: '700'},
    reason: {color: theme.textSecondary, fontSize: 13, marginTop: 8, textAlign: compact ? 'center' : 'right'},
    status: {color: theme.textSecondary, fontSize: 15, lineHeight: 22, marginTop: 16},
    footer: {color: theme.textSecondary, fontSize: 13, marginTop: 16, textAlign: 'center'},
  })
