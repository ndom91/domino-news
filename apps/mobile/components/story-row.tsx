import { plural, shortRelative, stripCitations } from '@dn/domain'
import { DESK_LABELS, type StoryListItem } from '@dn/schemas'
import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { type Tokens, useTokens } from '../lib/theme'
import { deskColors } from './ui'

export const tidy = (text: string) => stripCitations(text).replace(/\s+([.,;:])/g, '$1')

/**
 * The editorial list row: colour swatch kicker (or, with `ink`, a full desk-colour bar), condensed headline, summary and a meta line,
 * closed by a 1pt divider. Stories, narratives and timeline entries all use it.
 */
export function EditorialRow({
  swatch,
  ink,
  kicker,
  aside,
  title,
  summary,
  meta,
  footer,
  onPress,
  hint,
  style,
}: {
  swatch: string
  /** Text colour on `swatch`. When set, the kicker becomes a filled bar, as on story cards. */
  ink?: string
  kicker: string
  aside?: string
  title: string
  summary?: string | null
  meta?: ReactNode
  footer?: ReactNode
  onPress: () => void
  hint: string
  style?: StyleProp<ViewStyle>
}) {
  const styles = createStyles(useTokens())
  return (
    <View style={[styles.row, style]}>
      <Pressable
        accessibilityHint={hint}
        accessibilityLabel={title}
        accessibilityRole="link"
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        {ink ? (
          <View style={[styles.kicker, styles.bar, { backgroundColor: swatch }]}>
            <Text numberOfLines={1} style={[styles.kickerText, { color: ink }]}>
              {kicker}
            </Text>
            {aside ? <Text style={[styles.aside, { color: ink }]}>{aside}</Text> : null}
          </View>
        ) : (
          <View style={styles.kicker}>
            <View aria-hidden style={[styles.swatch, { backgroundColor: swatch }]} />
            <Text numberOfLines={1} style={styles.kickerText}>
              {kicker}
            </Text>
            {aside ? <Text style={styles.aside}>{aside}</Text> : null}
          </View>
        )}
        <Text style={styles.title}>{title}</Text>
        {summary ? (
          <Text numberOfLines={3} style={styles.summary}>
            {tidy(summary)}
          </Text>
        ) : null}
        {meta ? (
          <Text numberOfLines={1} style={styles.meta}>
            {meta}
          </Text>
        ) : null}
      </Pressable>
      {footer}
    </View>
  )
}

/**
 * `now` is when the list was fetched. Don't pass `new Date()` from render: the React Compiler
 * caches it for the screen's whole life.
 */
export function StoryRow({
  story,
  now,
  footer,
  style,
}: {
  story: StoryListItem
  now: string
  footer?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const styles = createStyles(useTokens())
  const router = useRouter()
  const { fill, ink } = deskColors(story.desk)
  const publishers = story.publishers
    .slice(0, 3)
    .map((publisher) => publisher.name)
    .join(' · ')
  return (
    <EditorialRow
      aside={shortRelative(story.lastUpdatedAt, new Date(now))}
      footer={footer}
      hint="Opens this story"
      ink={ink}
      kicker={story.desk ? DESK_LABELS[story.desk] : 'Story'}
      meta={
        <>
          <Text style={styles.metaStrong}>{plural(story.sourceCount, 'report')}</Text>
          {publishers ? ` · ${publishers}` : ''}
        </>
      }
      onPress={() => router.push(`/stories/${story.slug}`)}
      style={style}
      summary={story.summary}
      swatch={fill}
      title={story.title}
    />
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    row: {
      marginHorizontal: t.space[4],
      paddingVertical: t.space[5],
      gap: t.space[3],
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
    },
    body: { gap: t.space[2] },
    pressed: { opacity: 0.8 },
    kicker: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    swatch: { width: 10, height: 10 },
    bar: { minHeight: 28, paddingHorizontal: t.space[3] },
    kickerText: {
      color: t.color.text,
      flex: 1,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    aside: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
    title: {
      color: t.color.text,
      fontFamily: t.font.condensed,
      fontSize: 28,
      lineHeight: 29,
      letterSpacing: -0.4,
    },
    summary: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
    meta: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
    metaStrong: { color: t.color.text, fontFamily: t.font.semibold },
  })
