import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { type Tokens, useTokens } from '../lib/theme'
import { SectionHeading } from './story-detail/section-heading'

/** A sub-section title on a list page, inset to the rows' edge. */
export function FeedSectionHeading({ children }: { children: string }) {
  const styles = createStyles(useTokens())
  return (
    <View style={styles.section}>
      <SectionHeading>{children}</SectionHeading>
    </View>
  )
}

/** A flat notice on a list page: text behind a 3pt accent rule, no fill. */
export function FeedCallout({
  title,
  detail,
  children,
}: {
  title?: string
  detail?: string
  children?: ReactNode
}) {
  const styles = createStyles(useTokens())
  return (
    <View style={styles.callout}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {children}
    </View>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    section: { marginHorizontal: t.space[4], marginTop: t.space[8] },
    callout: {
      borderLeftColor: t.color.accent,
      borderLeftWidth: 3,
      gap: t.space[3],
      marginHorizontal: t.space[4],
      marginTop: t.space[5],
      paddingLeft: t.space[3],
    },
    title: { color: t.color.text, fontFamily: t.font.bold, fontSize: t.type.bodyLarge },
    detail: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
  })
