import { formatDate, layoutNarrative, plural, relationLabel } from '@dn/domain'
import { DESK_LABELS, type NarrativeDetail } from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { DeskHero } from '../../../components/desk-hero'
import { FollowToggle } from '../../../components/follow-toggle'
import { SectionHeading } from '../../../components/story-detail/section-heading'
import { StoryUpdates } from '../../../components/story-detail/story-updates'
import { EditorialRow } from '../../../components/story-row'
import { Button, deskColors, MessageView, QueryScreen, Screen } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

export default function NarrativeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const narrative = useQuery(queries.narrative(slug))
  const updates = useQuery(queries.narrativeUpdates(slug))

  return (
    <QueryScreen
      detail="This narrative may no longer be available."
      loading="Loading narrative"
      query={narrative}
      title="Narrative unavailable"
    >
      {(data) => (
        <NarrativeContent
          narrative={data}
          updates={updates.data?.items ?? []}
          retryUpdates={updates.isError ? () => void updates.refetch() : undefined}
        />
      )}
    </QueryScreen>
  )
}

// The marker sits level with the row's kicker line (row padding + half a meta line).
const MARKER_TOP = 21
const MARKER_SIZE = 14

function NarrativeContent({
  narrative,
  updates,
  retryUpdates,
}: {
  narrative: NarrativeDetail
  updates: Parameters<typeof StoryUpdates>[0]['items']
  retryUpdates?: () => void
}) {
  const t = useTokens()
  const styles = createStyles(t)
  const markerCenter = MARKER_TOP + MARKER_SIZE / 2
  const router = useRouter()
  const [lastMarkerCenter, setLastMarkerCenter] = useState<number | null>(null)
  // Oldest first, each with the earlier story it most directly continues, as on the web.
  const { rows } = layoutNarrative(narrative.stories, narrative.edges)
  const stories = rows.map((row) => row.node)
  const first = stories[0]
  const last = stories.at(-1)
  const { fill, ink } = deskColors(narrative.desk)
  const titleOf = new Map(stories.map((story) => [story.id, story.title]))

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Narrative' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <DeskHero
          fill={fill}
          ink={ink}
          sheet
          tags={[
            `Narrative${narrative.desk ? ` · ${DESK_LABELS[narrative.desk]}` : ''}`,
            plural(stories.length, 'story', 'stories'),
          ]}
          title={narrative.title}
        >
          {narrative.description ? (
            <Text style={[styles.description, { color: ink }]}>{narrative.description}</Text>
          ) : null}
          <View style={[styles.heroMeta, { borderColor: ink }]}>
            <Text style={[styles.heroMetaText, { color: ink }]}>
              {first && last
                ? `${formatDate(first.firstObservedAt)} to ${formatDate(last.firstObservedAt)}`
                : ''}
            </Text>
            <FollowToggle name={narrative.title} targetId={narrative.id} targetType="narrative" />
          </View>
        </DeskHero>

        <View style={styles.body}>
          <StoryUpdates items={updates} style={styles.flush} title="Recent updates" />
          {retryUpdates ? (
            <Button tone="light" onPress={retryUpdates}>
              Retry recent updates
            </Button>
          ) : null}

          <View style={styles.timeline}>
            <SectionHeading>Timeline</SectionHeading>
            {stories.length === 0 ? (
              <MessageView
                detail="Stories will appear here when this narrative is updated."
                title="No stories yet"
              />
            ) : (
              <View>
                {lastMarkerCenter ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.rail,
                      { top: markerCenter, height: lastMarkerCenter - markerCenter },
                    ]}
                  />
                ) : null}
                {rows.map(({ node: story, primary }, index) => {
                  const parentTitle = primary ? titleOf.get(primary.parentId) : undefined
                  return (
                    <View
                      key={story.id}
                      onLayout={
                        index === stories.length - 1
                          ? (event) =>
                              setLastMarkerCenter(event.nativeEvent.layout.y + markerCenter)
                          : undefined
                      }
                      style={styles.timelineItem}
                    >
                      <View style={styles.markerColumn}>
                        <View style={styles.marker} />
                      </View>
                      <EditorialRow
                        footer={
                          primary && parentTitle ? (
                            <Text style={styles.relation}>
                              {relationLabel(primary.relation)}: {parentTitle}
                            </Text>
                          ) : null
                        }
                        hint="Opens this story"
                        kicker={formatDate(story.firstObservedAt)}
                        meta={plural(story.sourceCount, 'report')}
                        onPress={() => router.push(`/stories/${story.slug}`)}
                        style={styles.entry}
                        summary={story.summary}
                        swatch={fill}
                        title={story.title}
                      />
                    </View>
                  )
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </Screen>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    description: {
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
    heroMetaText: { flexShrink: 1, fontFamily: t.font.semibold, fontSize: t.type.meta },
    // Inset to the sheet's edge plus the usual 16pt margin, as on Latest.
    // The body spaces its blocks, so the first one sits right under the hero's sheet.
    body: { gap: t.space[10], marginHorizontal: t.space[2] + t.space[4], paddingTop: t.space[2] },
    flush: { marginTop: 0 },
    timeline: { gap: t.space[2] },
    timelineItem: { flexDirection: 'row' },
    markerColumn: { alignItems: 'center', width: 24 },
    marker: {
      backgroundColor: t.color.accent,
      borderColor: t.color.canvas,
      borderRadius: MARKER_SIZE / 2,
      borderWidth: 3,
      height: MARKER_SIZE,
      marginTop: MARKER_TOP,
      width: MARKER_SIZE,
      zIndex: 1,
    },
    rail: { backgroundColor: t.color.borderStrong, left: 11, position: 'absolute', width: 2 },
    entry: { flex: 1, marginLeft: t.space[2], marginRight: 0 },
    relation: {
      color: t.color.textSecondary,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      lineHeight: 18,
    },
  })
