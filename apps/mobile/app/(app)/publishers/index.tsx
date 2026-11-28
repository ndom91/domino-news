import { countryName, plural } from '@dn/domain'
import { LEAN_LABELS, type PublisherStats } from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { PageHeader } from '../../../components/page-header'
import { PublisherLogo } from '../../../components/publisher-logo'
import { MessageView, QueryScreen, Screen, TextField } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

export default function PublishersScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const router = useRouter()
  const publishers = useQuery(queries.publishers())
  const [search, setSearch] = useState('')

  const term = search.trim().toLocaleLowerCase()

  return (
    <QueryScreen loading="Loading publishers" query={publishers} title="Publishers are unavailable">
      {(data) => {
        const items = data.items.filter((publisher) =>
          `${publisher.name} ${publisher.domain}`.toLocaleLowerCase().includes(term),
        )
        return (
          <Screen>
            <Stack.Screen options={{ title: 'Publishers' }} />
            <FlatList
              contentContainerStyle={styles.content}
              data={items}
              keyboardShouldPersistTaps="handled"
              keyExtractor={(publisher) => publisher.id}
              ListEmptyComponent={
                <View style={styles.inset}>
                  <MessageView
                    detail="Try a different publisher name or domain."
                    title={`No publishers match “${search.trim()}”`}
                  />
                </View>
              }
              ListHeaderComponent={
                <PageHeader
                  dek="See the publishers Domino Wire follows and how their reporting is used."
                  title="Publishers"
                >
                  <TextField
                    accessibilityLabel="Search publishers by name or domain"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={setSearch}
                    placeholder="Search publishers"
                    style={styles.input}
                    value={search}
                  />
                  <Text accessibilityLiveRegion="polite" style={styles.count}>
                    {plural(items.length, 'publisher')}
                  </Text>
                </PageHeader>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityHint="Opens this publisher"
                  accessibilityLabel={item.name}
                  accessibilityRole="link"
                  onPress={() => router.push(`/publishers/${item.slug}`)}
                  style={({ pressed }) => [styles.item, pressed ? styles.pressed : null]}
                >
                  <View style={styles.nameRow}>
                    <PublisherLogo size={32} slug={item.slug} />
                    <Text style={styles.name}>{item.name}</Text>
                  </View>
                  <Text style={styles.domain}>{item.domain}</Text>
                  <Text style={styles.meta}>{publisherMeta(item)}</Text>
                </Pressable>
              )}
            />
          </Screen>
        )
      }}
    </QueryScreen>
  )
}

function publisherMeta(publisher: PublisherStats): string {
  const kind = publisher.kind === 'official' ? 'Official source' : 'Newsroom'
  const country = publisher.countryCode ? countryName(publisher.countryCode) : 'International'
  const lean = publisher.lean ? LEAN_LABELS[publisher.lean] : 'Not assessed'
  return `${kind} · ${country} · ${lean}`
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    inset: { paddingHorizontal: t.space[4] },
    input: { marginTop: t.space[2] },
    count: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
    item: {
      marginHorizontal: t.space[4],
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      gap: t.space[2],
      paddingVertical: t.space[5],
    },
    pressed: { opacity: 0.8 },
    nameRow: { alignItems: 'center', flexDirection: 'row', gap: t.space[3] },
    name: {
      color: t.color.text,
      flex: 1,
      fontFamily: t.font.condensed,
      fontSize: 28,
      lineHeight: 29,
      letterSpacing: -0.4,
    },
    domain: { color: t.color.accentText, fontFamily: t.font.medium, fontSize: t.type.meta },
    meta: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
  })
