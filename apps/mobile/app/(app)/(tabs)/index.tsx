import { plural, shortRelative, stripCitations } from '@dn/domain'
import { DESK_LABELS, type StoryLead, type StoryListItem } from '@dn/schemas'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { SourceTrace } from '../../../components/story-detail/source-trace'
import {
  deskColors,
  LoadMoreFooter,
  MessageView,
  QueryScreen,
  Screen,
} from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

const tidy = (text: string) => stripCitations(text).replace(/\s+([.,;:])/g, '$1')

export default function LatestScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const front = useQuery(queries.front())
  const stories = useInfiniteQuery(queries.storyList())

  async function refresh() {
    await Promise.all([front.refetch(), stories.refetch()])
  }

  return (
    <QueryScreen loading="Loading stories" query={front} title="Stories are unavailable">
      {(frontPage) => (
        <QueryScreen loading="Loading stories" query={stories} title="Stories are unavailable">
          {({ pages }) => {
            const latest = pages
              .flatMap((page) => page.items)
              .filter((story) => story.id !== frontPage.lead?.id)
            const lead = frontPage.lead
            return (
              <Screen>
                <FlatList
                  contentContainerStyle={styles.content}
                  data={latest}
                  keyExtractor={(story) => story.id}
                  ListEmptyComponent={
                    <View style={styles.inset}>
                      <MessageView
                        detail="New stories usually arrive within 15 minutes."
                        title="No stories yet"
                      />
                    </View>
                  }
                  ListFooterComponent={
                    <View style={styles.inset}>
                      <LoadMoreFooter label="Show older stories" query={stories} />
                    </View>
                  }
                  ListHeaderComponent={
                    <>
                      <Text accessibilityRole="header" style={styles.srOnly}>
                        The latest reporting
                      </Text>
                      {lead ? (
                        <LeadStory
                          now={frontPage.editionAt}
                          stories={frontPage.stats.stories}
                          story={lead}
                        />
                      ) : null}
                      {lead ? <View aria-hidden style={styles.sheet} /> : null}
                    </>
                  }
                  refreshControl={
                    <RefreshControl
                      onRefresh={refresh}
                      refreshing={front.isRefetching || stories.isRefetching}
                      tintColor={lead ? deskColors(lead.desk).ink : t.color.accentText}
                    />
                  }
                  renderItem={({ item }) => <LatestRow now={frontPage.editionAt} story={item} />}
                />
              </Screen>
            )
          }}
        </QueryScreen>
      )}
    </QueryScreen>
  )
}

/** The story page's hero in miniature: full-bleed desk fill, condensed title, coverage trace. */
function LeadStory({ story, stories, now }: { story: StoryLead; stories: number; now: string }) {
  const styles = createStyles(useTokens())
  const router = useRouter()
  const { fill, ink } = deskColors(story.desk)
  const narrative = story.narratives[0]
  const publishers = new Set(story.sources.map((s) => s.publisher.id)).size
  return (
    <Pressable
      accessibilityHint="Opens this story"
      accessibilityLabel={story.title}
      accessibilityRole="link"
      onPress={() => router.push(`/stories/${story.slug}`)}
      style={({ pressed }) => [styles.hero, { backgroundColor: fill }, pressed && styles.pressed]}
    >
      {/* Extends the desk fill into iOS rubber-band overscroll. */}
      <View
        aria-hidden
        pointerEvents="none"
        style={[styles.overscroll, { backgroundColor: fill }]}
      />
      <View style={[styles.tags, { borderColor: ink }]}>
        <Text numberOfLines={1} style={[styles.tag, { color: ink, flex: 1 }]}>
          Most reported{story.desk ? ` · ${DESK_LABELS[story.desk]}` : ''}
        </Text>
        <Text style={[styles.tag, { color: ink }]}>
          {plural(stories, 'story', 'stories')} today
        </Text>
      </View>
      {narrative ? (
        <Text numberOfLines={1} style={[styles.narrative, { color: ink }]}>
          {narrative.title}
        </Text>
      ) : null}
      <Text style={[styles.heroTitle, { color: ink }]}>{story.title}</Text>
      {story.summary ? (
        <Text numberOfLines={5} style={[styles.heroSummary, { color: ink }]}>
          {tidy(story.summary.body)}
        </Text>
      ) : null}
      <View style={[styles.heroMeta, { borderColor: ink }]}>
        <Text style={[styles.heroMetaText, { color: ink }]}>
          {plural(publishers, 'publisher')} · {plural(story.sources.length, 'report')}
        </Text>
        <SourceTrace compact ink={ink} now={now} sources={story.sources} />
      </View>
    </Pressable>
  )
}

/** One editorial row: desk kicker, condensed headline, summary and who reported it. */
function LatestRow({ story, now }: { story: StoryListItem; now: string }) {
  const styles = createStyles(useTokens())
  const router = useRouter()
  const { fill } = deskColors(story.desk)
  const publishers = story.publishers
    .slice(0, 3)
    .map((publisher) => publisher.name)
    .join(' · ')
  return (
    <Pressable
      accessibilityHint="Opens this story"
      accessibilityLabel={story.title}
      accessibilityRole="link"
      onPress={() => router.push(`/stories/${story.slug}`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.kicker}>
        <View aria-hidden style={[styles.swatch, { backgroundColor: fill }]} />
        <Text numberOfLines={1} style={[styles.tag, styles.kickerText]}>
          {story.desk ? DESK_LABELS[story.desk] : 'Story'}
        </Text>
        <Text style={styles.time}>{shortRelative(story.lastUpdatedAt, new Date(now))}</Text>
      </View>
      <Text style={styles.title}>{story.title}</Text>
      {story.summary ? (
        <Text numberOfLines={3} style={styles.summary}>
          {tidy(story.summary)}
        </Text>
      ) : null}
      <Text numberOfLines={1} style={styles.meta}>
        <Text style={styles.metaStrong}>{plural(story.sourceCount, 'report')}</Text>
        {publishers ? ` · ${publishers}` : ''}
      </Text>
    </Pressable>
  )
}

const SHEET_OVERLAP = 20

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    inset: { paddingHorizontal: t.space[4] },
    srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
    pressed: { opacity: 0.8 },
    hero: {
      paddingHorizontal: t.space[4],
      paddingTop: t.space[5],
      paddingBottom: t.space[6] + SHEET_OVERLAP,
    },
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
    narrative: {
      fontFamily: t.font.semibold,
      fontSize: t.type.label,
      textDecorationLine: 'underline',
      marginBottom: t.space[2],
    },
    heroTitle: { fontFamily: t.font.condensed, fontSize: 40, lineHeight: 40, letterSpacing: -0.8 },
    heroSummary: {
      fontFamily: t.font.regular,
      fontSize: 17,
      lineHeight: 26.5,
      marginTop: t.space[4],
    },
    heroMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.space[3],
      borderTopWidth: 1,
      paddingTop: t.space[3],
      marginTop: t.space[5],
    },
    heroMetaText: { fontFamily: t.font.semibold, fontSize: t.type.meta },
    // The list reads as a paper sheet laid over the hero, as on the story page.
    sheet: {
      backgroundColor: t.color.canvas,
      borderTopColor: t.color.rule,
      borderTopWidth: 6,
      height: SHEET_OVERLAP,
      marginHorizontal: t.space[2],
      marginTop: -SHEET_OVERLAP,
    },
    row: {
      // Margin, not padding, so the divider spans the same width as the heading's rule.
      marginHorizontal: t.space[2] + t.space[4],
      paddingVertical: t.space[5],
      gap: t.space[2],
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
    },
    kicker: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    swatch: { width: 10, height: 10 },
    kickerText: { color: t.color.text, flex: 1, letterSpacing: 0.6 },
    time: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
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
