import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { type Tokens, useTokens } from '../lib/theme'

/**
 * A list page's title: condensed headline over an ink rule, like the hero's tags row. `action` sits beside the title (e.g. a settings button).
 */
export function PageHeader({
  title,
  dek,
  action,
  children,
}: {
  title: string
  dek?: string
  action?: ReactNode
  children?: ReactNode
}) {
  const styles = createStyles(useTokens())
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {action}
      </View>
      {dek ? <Text style={styles.dek}>{dek}</Text> : null}
      {children}
    </View>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    header: {
      marginHorizontal: t.space[4],
      paddingTop: t.space[6],
      paddingBottom: t.space[4],
      gap: t.space[2],
      // Ink, not the accent, so it doesn't double up with a SectionHeading's orange rule below.
      borderBottomColor: t.color.rule,
      borderBottomWidth: 2,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    title: {
      color: t.color.text,
      flex: 1,
      fontFamily: t.font.condensed,
      fontSize: 44,
      lineHeight: 44,
      letterSpacing: -0.8,
      textTransform: 'uppercase',
    },
    dek: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
  })
