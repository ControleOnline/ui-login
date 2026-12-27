import React, {useState} from 'react'
import {ActivityIndicator, Pressable, Text, View} from 'react-native'
import Icon from 'react-native-vector-icons/Feather'

/** Requesting application, permission badge and the collapsed "?" help. */
export const AppSummary = ({copy, callbackHost, styles, theme}) => {
  const [helpOpen, setHelpOpen] = useState(false)
  const initial = (copy.appName || '?').trim().charAt(0).toUpperCase()

  return (
    <View style={styles.appCard}>
      <View style={styles.appHeader}>
        <View style={styles.appAvatar}>
          <Text style={styles.appAvatarText}>{initial}</Text>
        </View>
        <View style={styles.appInfo}>
          <Text style={styles.appName}>{copy.appName}</Text>
          {callbackHost ? <Text style={styles.appHost}>{callbackHost}</Text> : null}
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{copy.badge}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{expanded: helpOpen}}
        onPress={() => setHelpOpen(open => !open)}
        style={styles.helpToggle}
        testID="mcp-consent-help">
        <Icon name="help-circle" size={16} color={theme.linkText} />
        <Text style={styles.linkText}>{copy.helpToggle}</Text>
      </Pressable>
      {helpOpen ? (
        <>
          <Text style={styles.helpBody}>{copy.body}</Text>
          <Text style={styles.helpBody}>{copy.permission}</Text>
        </>
      ) : null}
    </View>
  )
}

/** Error alert (icon + text, never color only) with an optional action. */
export const ErrorAlert = ({title, text, actionLabel, onAction, styles, theme, testID}) => (
  <View accessibilityRole="alert" style={styles.alert} testID={testID}>
    <Icon name="alert-circle" size={18} color={theme.errorText} />
    <View style={styles.alertBody}>
      <Text style={styles.alertTitle}>{title}</Text>
      {text ? <Text style={styles.alertText}>{text}</Text> : null}
      {actionLabel ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.alertAction}>
          <Text style={styles.linkText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  </View>
)

export const OrganizationsSkeleton = ({copy, styles}) => (
  <View accessibilityLabel={copy.loadingOrganizations} testID="mcp-consent-loading">
    <View style={styles.skeleton} />
    <View style={styles.skeleton} />
    <View style={styles.skeleton} />
  </View>
)

export const NoOrganizations = ({copy, styles, theme}) => (
  <View style={styles.empty} testID="mcp-consent-empty">
    <Icon name="briefcase" size={22} color={theme.textSecondary} />
    <Text style={styles.emptyTitle}>{copy.noOrganizationsTitle}</Text>
    <Text style={styles.emptyText}>{copy.noOrganizationsHint}</Text>
  </View>
)

/**
 * "Não autorizar" stays separated from the primary action. The primary button
 * is omitted when there is nothing to authorize (load error, no organization).
 */
export const ConsentActions = ({
  copy,
  styles,
  theme,
  busy,
  showApprove,
  approveLabel,
  approveDisabled,
  onApprove,
  onDeny,
}) => (
  <>
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onDeny}
        style={[styles.button, styles.deny, busy && styles.disabled]}
        testID="mcp-consent-deny">
        <Text style={styles.denyText}>{copy.deny}</Text>
      </Pressable>
      {showApprove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{disabled: approveDisabled || busy, busy}}
          disabled={approveDisabled || busy}
          onPress={onApprove}
          style={[styles.button, styles.approve, (approveDisabled || busy) && styles.disabled]}
          testID="mcp-consent-approve">
          {busy ? (
            <ActivityIndicator color={theme.buttonText} />
          ) : (
            <Text style={styles.approveText}>{approveLabel}</Text>
          )}
        </Pressable>
      ) : null}
    </View>
    {showApprove && approveDisabled && !busy ? (
      <Text style={styles.reason} testID="mcp-consent-selection-required">
        {copy.selectionRequired}
      </Text>
    ) : null}
  </>
)
