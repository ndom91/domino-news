import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { type Tokens, useTokens } from '../lib/theme'

const SHEET_OVERLAP = 20

/**
 * A detail page's full-bleed hero, as on Latest: tags row, condensed title and `children`
 * (drawn by the caller in `ink`). With `sheet`, a canvas sheet tab overlaps its bottom edge.
 */
export function DeskHero({
  fill,
  ink,
  tags: [left, right],
  title,
  children,
  sheet = false,
}: {
  fill: string
  ink: string
  tags: [string, string?]
  title: string
  children?: ReactNode
  sheet?: boolean
}) {
  const t = useTokens()
  const styles = createStyles(t)
  return (
    <>
      <View
        style={[
          styles.hero,
          { backgroundColor: fill, paddingBottom: t.space[6] + (sheet ? SHEET_OVERLAP : 0) },
        ]}
      >
        {/* Extends the fill into iOS rubber-band overscroll. */}
        <View
          aria-hidden
          pointerEvents="none"
          style={[styles.overscroll, { backgroundColor: fill }]}
        />
        <View style={[styles.tags, { borderColor: ink }]}>
          <Text numberOfLines={1} style={[styles.tag, { color: ink, flex: 1 }]}>
            {left}
          </Text>
          {right ? <Text style={[styles.tag, { color: ink }]}>{right}</Text> : null}
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: ink }]}>
          {title}
        </Text>
        {children}
      </View>
      {sheet ? <View aria-hidden style={styles.sheet} /> : null}
    </>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    hero: { paddingHorizontal: t.space[4], paddingTop: t.space[5] },
    overscroll: { position: 'absolute', top: -1000, height: 1000, left: 0, right: 0 },
    tags: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: t.space[3],
      borderBottomWidth: 2,
      paddingBottom: t.space[3],
      marginBottom: t.space[3],
    },
    tag: { fontFamily: t.font.bold, fontSize: t.type.meta, textTransform: 'uppercase' },
    title: { fontFamily: t.font.condensed, fontSize: 40, lineHeight: 40, letterSpacing: -0.8 },
    sheet: {
      backgroundColor: t.color.canvas,
      borderTopColor: t.color.rule,
      borderTopWidth: 6,
      height: SHEET_OVERLAP,
      marginHorizontal: t.space[2],
      marginTop: -SHEET_OVERLAP,
    },
  })
