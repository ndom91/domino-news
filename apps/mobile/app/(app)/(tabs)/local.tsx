import { countryName, localScopeTitle } from '@dn/domain'
import Feather from '@expo/vector-icons/Feather'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { FeedSectionHeading } from '../../../components/feed-blocks'
import { PageHeader } from '../../../components/page-header'
import { StoryRow } from '../../../components/story-row'
import { Button, LoadMoreFooter, MessageView, QueryScreen, Screen } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

export default function LocalScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const router = useRouter()
  const feed = useInfiniteQuery(queries.local())
  return (
    <QueryScreen loading="Loading local stories" query={feed} title="Local stories unavailable">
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
              ListHeaderComponent={
                <PageHeader
                  action={
                    first?.source === 'saved' ? (
                      <Pressable
                        accessibilityLabel="Edit your location"
                        accessibilityHint="Opens Account settings"
                        accessibilityRole="button"
                        onPress={() => router.push('/account')}
                        style={({ pressed }) => [styles.settings, pressed && styles.pressed]}
                      >
                        <Feather name="settings" size={20} color={t.color.textSecondary} />
                      </Pressable>
                    ) : null
                  }
                  dek="Stories from your city, local area and country."
                  title="Local"
                >
                  {first?.source === 'request' && first.locality ? (
                    <Text style={styles.text}>
                      Showing {countryName(first.locality.country)} from your current connection.
                      This location is not saved.
                    </Text>
                  ) : null}
                  {first?.source !== 'saved' ? (
                    <Button tone="light" onPress={() => router.push('/account')}>
                      Set your location
                    </Button>
                  ) : null}
                  {feed.isRefetchError ? (
                    <Text style={styles.text}>Couldn’t refresh. Showing saved results.</Text>
                  ) : null}
                </PageHeader>
              }
              ListEmptyComponent={
                <View style={styles.inset}>
                  <MessageView
                    title={first?.locality ? 'No local stories yet' : 'Set your location'}
                    detail={
                      first?.locality
                        ? 'New reporting will appear here when its location matches.'
                        : 'Choose a country in Account to see local stories.'
                    }
                  />
                </View>
              }
              ListFooterComponent={
                <View style={styles.inset}>
                  <LoadMoreFooter label="Show more local stories" query={feed} />
                </View>
              }
              refreshControl={
                <RefreshControl
                  refreshing={feed.isRefetching}
                  onRefresh={() => void feed.refetch()}
                />
              }
              renderItem={({ item, index }) => (
                <>
                  {first?.locality && (index === 0 || items[index - 1]?.scope !== item.scope) ? (
                    <FeedSectionHeading>
                      {localScopeTitle(item.scope, first.locality)}
                    </FeedSectionHeading>
                  ) : null}
                  <StoryRow story={item.story} now={now} />
                </>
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
    settings: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: t.size.tap,
      minWidth: t.size.tap,
    },
    pressed: { opacity: 0.7 },
    text: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 22,
    },
  })
