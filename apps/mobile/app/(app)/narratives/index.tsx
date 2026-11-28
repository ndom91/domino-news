import { plural, shortRelative } from '@dn/domain'
import { DESK_LABELS } from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { PageHeader } from '../../../components/page-header'
import { EditorialRow } from '../../../components/story-row'
import { deskColors, MessageView, QueryScreen, Screen } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

export default function NarrativesScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const router = useRouter()
  const narratives = useQuery(queries.narratives())

  return (
    <QueryScreen loading="Loading narratives" query={narratives} title="Narratives are unavailable">
      {({ items }) => {
        const now = new Date(narratives.dataUpdatedAt)
        return (
          <Screen>
            <FlatList
              contentContainerStyle={styles.content}
              data={items}
              keyExtractor={(narrative) => narrative.id}
              ListEmptyComponent={
                <View style={styles.inset}>
                  <MessageView
                    detail="A narrative appears once several related stories are linked together."
                    title="No narratives yet"
                  />
                </View>
              }
              ListHeaderComponent={
                <PageHeader
                  dek="Follow connected stories over time, from what happened first to what followed."
                  title="Narratives"
                >
                  <Text accessibilityLiveRegion="polite" style={styles.count}>
                    {plural(items.length, 'narrative')}
                  </Text>
                </PageHeader>
              }
              refreshControl={
                <RefreshControl
                  onRefresh={async () => {
                    await narratives.refetch()
                  }}
                  refreshing={narratives.isRefetching}
                  tintColor={t.color.accentText}
                />
              }
              renderItem={({ item }) => (
                <EditorialRow
                  aside={`Updated ${shortRelative(item.updatedAt, now)}`}
                  hint="Opens this narrative"
                  kicker={item.desk ? DESK_LABELS[item.desk] : 'Narrative'}
                  meta={plural(item.storyCount, 'story', 'stories')}
                  onPress={() => router.push(`/narratives/${item.slug}`)}
                  summary={item.description}
                  swatch={deskColors(item.desk).fill}
                  title={item.title}
                />
              )}
            />
          </Screen>
        )
      }}
    </QueryScreen>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    inset: { paddingHorizontal: t.space[4] },
    count: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
  })
