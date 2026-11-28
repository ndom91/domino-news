import {
  countryName,
  ONE_SIDED_MIN_RATED,
  ONE_SIDED_SHARE,
  plural,
  readingGapLabel,
} from '@dn/domain'
import { savePreferencesMutation } from '@dn/queries'
import type { Insights } from '@dn/schemas'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FeedCallout, FeedSectionHeading } from '../../../../components/feed-blocks'
import { PageHeader } from '../../../../components/page-header'
import { StoryRow } from '../../../../components/story-row'
import { Button, QueryScreen, Screen } from '../../../../components/ui'
import { api, queries } from '../../../../lib/api'
import { type Tokens, useTokens } from '../../../../lib/theme'

export default function BlindspotScreen() {
  const styles = createStyles(useTokens())
  const router = useRouter()
  const queryClient = useQueryClient()
  const insights = useQuery(queries.insights())
  const enableHistory = useMutation(savePreferencesMutation(api, queryClient))

  return (
    <QueryScreen loading="Loading Blindspot" query={insights} title="Blindspot is unavailable">
      {(data) => {
        const now = new Date(insights.dataUpdatedAt).toISOString()
        return (
          <Screen>
            <ScrollView contentContainerStyle={styles.content}>
              <PageHeader
                dek={data.enabled ? plural(data.readCount, 'story read') : 'Reading history is off'}
                title="Blindspot"
              />

              {!data.enabled ? (
                <FeedCallout
                  detail="Blindspot uses only the stories you open to show new developments in narratives you read and regions or desks you rarely read. It never guesses your politics."
                  title="See what you miss"
                >
                  <Text style={styles.note}>Stories you open are kept for 30 days.</Text>
                  <Button
                    disabled={enableHistory.isPending}
                    onPress={() => enableHistory.mutate({ rememberReads: true })}
                  >
                    {enableHistory.isPending ? 'Turning on history…' : 'Remember what I read'}
                  </Button>
                  {enableHistory.isError ? (
                    <Text accessibilityLiveRegion="polite" style={styles.error}>
                      Couldn’t turn on reading history. Try again.
                    </Text>
                  ) : null}
                </FeedCallout>
              ) : (
                <ReadingInsights
                  data={data}
                  now={now}
                  onManageHistory={() => router.navigate('/account/history')}
                />
              )}

              <OneSidedCoverage data={data.oneSided} now={now} />
            </ScrollView>
          </Screen>
        )
      }}
    </QueryScreen>
  )
}

function ReadingInsights({
  data,
  now,
  onManageHistory,
}: {
  data: Insights
  now: string
  onManageHistory: () => void
}) {
  const styles = createStyles(useTokens())
  const hasInsights = data.missedDevelopments.length > 0 || data.gaps.length > 0

  return (
    <>
      {!hasInsights ? (
        <FeedCallout
          detail="Open a few stories, and this page will show new developments in the narratives you read and the regions or desks you rarely read."
          title="Nothing to show yet"
        />
      ) : null}

      {data.missedDevelopments.length > 0 ? (
        <>
          <FeedSectionHeading>Since you last read</FeedSectionHeading>
          {data.missedDevelopments.map(({ narrative, stories }) => (
            <View key={narrative.id}>
              <View style={styles.narrative}>
                <Text style={styles.narrativeTitle}>{narrative.title}</Text>
                <Text style={styles.caption}>
                  {plural(stories.length, 'new development')} since you last read this narrative
                </Text>
              </View>
              {stories.map((story) => (
                <StoryRow key={story.id} now={now} story={story} />
              ))}
            </View>
          ))}
        </>
      ) : null}

      {data.gaps.length > 0 ? (
        <>
          <FeedSectionHeading>You rarely read</FeedSectionHeading>
          {data.gaps.map((gap) => (
            <View key={`${gap.kind}-${gap.key}`} style={styles.gap}>
              <Text style={styles.gapTitle}>{readingGapLabel(gap)}</Text>
              <Text style={styles.caption}>
                {plural(gap.storiesThisWeek, 'story', 'stories')} this week ·{' '}
                {gap.yourReads === 0 ? 'none read by you' : `${gap.yourReads} read by you`}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      <View style={styles.historyNote}>
        <Text style={styles.note}>Based on stories you opened in the last 30 days.</Text>
        <Button onPress={onManageHistory} tone="light">
          Manage reading history
        </Button>
      </View>
    </>
  )
}

function OneSidedCoverage({ data, now }: { data: Insights['oneSided']; now: string }) {
  const styles = createStyles(useTokens())
  const country = data.country ? countryName(data.country) : null

  return (
    <>
      <FeedSectionHeading>
        {country ? `Covered mostly by one side in ${country}` : 'Covered mostly by one side'}
      </FeedSectionHeading>
      <View style={styles.intro}>
        <Text style={styles.description}>
          Stories from this week where at least {ONE_SIDED_MIN_RATED} rated publishers cover them
          and {Math.round(ONE_SIDED_SHARE * 100)}% or more lean the same way. Lean is relative to
          that country’s media.
        </Text>
        {data.stories.length === 0 ? (
          <Text style={styles.note}>
            {country
              ? `No one-sided stories in ${country} this week.`
              : 'No stories this week have enough rated publishers yet.'}
          </Text>
        ) : null}
      </View>
      {data.stories.map(({ story, lean }) => {
        const rated = lean.publishers.filter((publisher) => publisher.lean).length
        return (
          <StoryRow
            footer={
              <Text style={styles.oneSidedCaption}>
                {lean.oneSided ? `Mostly ${lean.oneSided}-leaning` : 'Mixed coverage'} · {rated} of{' '}
                {plural(lean.publishers.length, 'publisher')} rated
              </Text>
            }
            key={story.id}
            now={now}
            story={story}
          />
        )
      })}
    </>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    intro: { gap: t.space[3], marginHorizontal: t.space[4], marginTop: t.space[3] },
    description: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
    note: {
      color: t.color.textMuted,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      lineHeight: 18,
    },
    error: {
      color: t.color.error,
      fontFamily: t.font.medium,
      fontSize: t.type.body,
      lineHeight: 22,
    },
    narrative: { gap: t.space[1], marginHorizontal: t.space[4], marginTop: t.space[5] },
    narrativeTitle: {
      color: t.color.text,
      fontFamily: t.font.condensed,
      fontSize: 24,
      lineHeight: 26,
    },
    caption: {
      color: t.color.textMuted,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      lineHeight: 18,
    },
    gap: {
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      gap: t.space[1],
      marginHorizontal: t.space[4],
      paddingVertical: t.space[4],
    },
    gapTitle: { color: t.color.text, fontFamily: t.font.condensed, fontSize: 22, lineHeight: 24 },
    historyNote: { gap: t.space[3], marginHorizontal: t.space[4], marginTop: t.space[8] },
    oneSidedCaption: {
      color: t.color.textMuted,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      textTransform: 'uppercase',
    },
  })
