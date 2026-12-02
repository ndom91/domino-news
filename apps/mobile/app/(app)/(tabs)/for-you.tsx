import { forYouReasonText } from '@dn/domain'
import type { ForYouReason, ForYouResponse } from '@dn/schemas'
import Feather from '@expo/vector-icons/Feather'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { AudioBriefing } from '../../../components/audio-briefing'
import { FeedCallout } from '../../../components/feed-blocks'
import { PageHeader } from '../../../components/page-header'
import { StoryRow } from '../../../components/story-row'
import { Button, LoadMoreFooter, MessageView, QueryScreen, Screen } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'
import { useStoryFeedback } from '../../../lib/use-story-feedback'

type FeedItem = ForYouResponse['items'][number]

export default function ForYouScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const router = useRouter()
  const feed = useInfiniteQuery(queries.forYou())

  async function refresh() {
    await feed.refetch()
  }

  return (
    <QueryScreen loading="Building your feed" query={feed} title="For You is unavailable">
      {({ pages }) => {
        const first = pages[0]
        const items = pages.flatMap((page) => page.items)
        const now = new Date(feed.dataUpdatedAt).toISOString()
        return (
          <Screen>
            <FlatList
              contentContainerStyle={styles.content}
              data={items}
              keyExtractor={(item) => item.story.id}
              ListEmptyComponent={
                <View style={styles.inset}>
                  <MessageView
                    detail="Check back soon for newly reported stories."
                    title="Nothing new yet"
                  />
                </View>
              }
              ListFooterComponent={
                <View style={styles.inset}>
                  <LoadMoreFooter label="Show more stories" query={feed} />
                </View>
              }
              ListHeaderComponent={
                <>
                  <PageHeader
                    dek="Ranked around the regions, desks and topics you pick. Wider news still appears."
                    title="For You"
                  />
                  {/* The player is styled for the dark band, so it keeps a band panel of its own. */}
                  <View style={styles.audio}>
                    <AudioBriefing
                      available={
                        first?.items
                          .slice(0, 5)
                          .some(({ story }) => Boolean(story.summary?.trim())) ?? false
                      }
                    />
                  </View>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => router.push('/briefing')}
                    style={({ pressed }) => [styles.briefingLink, pressed && styles.pressed]}
                  >
                    <Text style={styles.briefingLinkText}>View briefing stories</Text>
                    <Feather color={t.color.accentText} name="chevron-right" size={18} />
                  </Pressable>
                  {!first?.personalised ? (
                    <FeedCallout
                      detail="Pick what matters to you and matching stories will move to the top."
                      title="Make this feed yours"
                    >
                      <Button onPress={() => router.push('/account')}>Choose your picks</Button>
                    </FeedCallout>
                  ) : null}
                </>
              }
              refreshControl={
                <RefreshControl
                  onRefresh={refresh}
                  refreshing={feed.isRefetching}
                  tintColor={t.color.accentText}
                />
              }
              renderItem={({ item }) => <ForYouRow item={item} now={now} />}
            />
          </Screen>
        )
      }}
    </QueryScreen>
  )
}

function ForYouRow({ item, now }: { item: FeedItem; now: string }) {
  const t = useTokens()
  const styles = createStyles(t)
  const { signal, hidden, update, isPending, isError } = useStoryFeedback(
    item.story.id,
    item.feedback,
  )

  if (hidden) {
    return (
      <View accessibilityRole="alert" style={styles.hiddenRow}>
        <Feather color={t.color.textMuted} name="eye-off" size={18} />
        <View style={styles.hiddenText}>
          <Text style={styles.hiddenTitle}>Hidden from For You</Text>
          <Text numberOfLines={1} style={styles.hiddenStory}>
            {item.story.title}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isPending }}
          disabled={isPending}
          onPress={() => update(null)}
          style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
        >
          <Text style={styles.undoText}>Undo</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <StoryRow
      footer={
        <>
          <View style={styles.footer}>
            <View style={styles.why}>
              <Text style={styles.whyTitle}>Why you’re seeing this</Text>
              <Text style={styles.whyText}>{reasonText(item.reasons)}</Text>
            </View>
            <Pressable
              accessibilityLabel="More like this"
              accessibilityRole="button"
              accessibilityState={{ disabled: isPending, selected: signal === 'more' }}
              disabled={isPending}
              onPress={() => update(signal === 'more' ? null : 'more')}
              style={({ pressed }) => [styles.feedbackButton, pressed && styles.pressed]}
            >
              <Feather
                color={signal === 'more' ? t.color.accentText : t.color.textMuted}
                name="thumbs-up"
                size={18}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Less like this"
              accessibilityRole="button"
              accessibilityState={{ disabled: isPending }}
              disabled={isPending}
              onPress={() => update('less')}
              style={({ pressed }) => [styles.feedbackButton, pressed && styles.pressed]}
            >
              <Feather color={t.color.textMuted} name="thumbs-down" size={18} />
            </Pressable>
          </View>
          {isError ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              Couldn’t save that. Try again.
            </Text>
          ) : null}
        </>
      }
      now={now}
      story={item.story}
    />
  )
}

function reasonText(reasons: ForYouReason[]): string {
  if (reasons.length === 0) return 'One of the most widely covered stories right now.'
  return reasons.slice(0, 2).map(forYouReasonText).join(' · ')
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    inset: { paddingHorizontal: t.space[4] },
    audio: {
      backgroundColor: t.color.band,
      marginHorizontal: t.space[4],
      marginTop: t.space[4],
      paddingBottom: t.space[4],
      paddingHorizontal: t.space[4],
    },
    briefingLink: {
      alignItems: 'center',
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: t.space[2],
      justifyContent: 'space-between',
      marginHorizontal: t.space[4],
      minHeight: t.size.tap,
      paddingVertical: t.space[2],
    },
    briefingLinkText: { color: t.color.text, fontFamily: t.font.semibold, fontSize: t.type.body },
    footer: { alignItems: 'center', flexDirection: 'row', gap: t.space[1] },
    why: { flex: 1, gap: 2 },
    whyTitle: {
      color: t.color.textMuted,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      textTransform: 'uppercase',
    },
    whyText: {
      color: t.color.textSecondary,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      lineHeight: 18,
    },
    feedbackButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: t.size.tap,
      minWidth: t.size.tap,
    },
    hiddenRow: {
      alignItems: 'center',
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: t.space[3],
      marginHorizontal: t.space[4],
      paddingVertical: t.space[3],
    },
    hiddenText: { flex: 1, gap: 2 },
    hiddenTitle: { color: t.color.textSecondary, fontFamily: t.font.bold, fontSize: t.type.meta },
    hiddenStory: { color: t.color.textMuted, fontFamily: t.font.regular, fontSize: t.type.meta },
    undo: { justifyContent: 'center', minHeight: t.size.tap, paddingHorizontal: t.space[2] },
    undoText: { color: t.color.accentText, fontFamily: t.font.bold, fontSize: t.type.meta },
    error: { color: t.color.error, fontFamily: t.font.medium, fontSize: t.type.meta },
    pressed: { opacity: 0.65 },
  })
