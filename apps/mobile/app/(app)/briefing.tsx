import { forYouReasonText } from '@dn/domain'
import type { BriefingResponse } from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FeedCallout, FeedSectionHeading } from '../../components/feed-blocks'
import { PageHeader } from '../../components/page-header'
import { StoryRow } from '../../components/story-row'
import { Button, QueryScreen, Screen } from '../../components/ui'
import { queries } from '../../lib/api'
import { type Tokens, useTokens } from '../../lib/theme'
import { useStoryFeedback } from '../../lib/use-story-feedback'

export default function BriefingScreen() {
  const styles = createStyles(useTokens())
  const briefing = useQuery({
    ...queries.briefing(),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
  return (
    <QueryScreen loading="Loading briefing" query={briefing} title="Briefing unavailable">
      {(data) => (
        <Screen>
          <ScrollView contentContainerStyle={styles.content}>
            <PageHeader
              dek={
                data.since
                  ? 'What changed since your last briefing.'
                  : 'Your first briefing: a considered view of the news now.'
              }
              title="Briefing"
            />
            {!data.personalised ? (
              <FeedCallout detail="Choose regions, desks and topics in Account to make this briefing yours." />
            ) : null}
            {!data.sections.length ? (
              <FeedCallout detail="No stories in the last three days yet." />
            ) : null}
            {data.sections.map((section) => (
              <View key={section.kind}>
                <FeedSectionHeading>{section.title}</FeedSectionHeading>
                <Text style={[styles.text, styles.description]}>{section.description}</Text>
                {section.items.map((item) => (
                  <BriefingRow key={item.story.id} item={item} now={data.openedAt} />
                ))}
              </View>
            ))}
          </ScrollView>
        </Screen>
      )}
    </QueryScreen>
  )
}

function BriefingRow({
  item,
  now,
}: {
  item: BriefingResponse['sections'][number]['items'][number]
  now: string
}) {
  const styles = createStyles(useTokens())
  const { signal, hidden, update, isPending, isError } = useStoryFeedback(
    item.story.id,
    item.feedback,
  )
  const reason = item.reasons[0]
  if (hidden)
    return (
      <View style={styles.hiddenRow}>
        <Text style={[styles.meta, styles.hiddenText]}>
          Hidden from your Briefing: {item.story.title}
        </Text>
        <Button disabled={isPending} onPress={() => update(null)} tone="light">
          Undo
        </Button>
      </View>
    )
  return (
    <StoryRow
      footer={
        <View style={styles.footer}>
          {item.update ? <Text style={styles.meta}>{item.update.description}</Text> : null}
          <Text style={styles.meta}>
            {reason ? `${forYouReasonText(reason)}.` : 'Included to keep your briefing broad.'}
          </Text>
          <View style={styles.actions}>
            <Button
              tone="light"
              disabled={isPending}
              accessibilityLabel={`More stories like ${item.story.title}`}
              onPress={() => update(signal === 'more' ? null : 'more')}
            >
              {signal === 'more' ? 'Undo more' : 'More'}
            </Button>
            <Button
              tone="light"
              disabled={isPending}
              accessibilityLabel={`Fewer stories like ${item.story.title}`}
              onPress={() => update('less')}
            >
              Less
            </Button>
          </View>
          {isError ? <Text style={styles.error}>Couldn’t save that. Try again.</Text> : null}
        </View>
      }
      now={now}
      story={item.story}
    />
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    text: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 22,
    },
    description: { marginHorizontal: t.space[4], marginTop: t.space[3] },
    meta: {
      color: t.color.textMuted,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      lineHeight: 18,
    },
    footer: { gap: t.space[2] },
    actions: { flexDirection: 'row', gap: t.space[2] },
    hiddenRow: {
      alignItems: 'center',
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: t.space[3],
      marginHorizontal: t.space[4],
      paddingVertical: t.space[3],
    },
    hiddenText: { flex: 1 },
    error: { color: t.color.error, fontFamily: t.font.medium, fontSize: t.type.meta },
  })
