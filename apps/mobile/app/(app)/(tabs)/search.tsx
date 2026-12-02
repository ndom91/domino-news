import { plural, shortRelative } from '@dn/domain'
import { DESK_LABELS, type SearchHit, type SearchResponse } from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { PageHeader } from '../../../components/page-header'
import { EditorialRow } from '../../../components/story-row'
import {
  deskColors,
  LoadingView,
  MessageView,
  Screen,
  TextField,
  useUiStyles,
} from '../../../components/ui'
import { isUnauthorized, queries } from '../../../lib/api'
import { type Tokens, useTokens } from '../../../lib/theme'

export default function SearchScreen() {
  const styles = createStyles(useTokens())
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState('')
  const search = useQuery(queries.search({ q: submitted }))
  const canSubmit = draft.trim().length > 0

  function submit() {
    if (canSubmit) setSubmitted(draft.trim())
  }

  if (isUnauthorized(search.error)) return <Redirect href="/sign-in" />

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PageHeader dek="Find a story or narrative across the reporting we track." title="Search">
          <View style={styles.searchRow}>
            <TextField
              accessibilityLabel="Search stories and narratives"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              placeholder="Search the news"
              returnKeyType="search"
              style={styles.input}
              value={draft}
            />
            <Pressable
              accessibilityLabel="Search"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
              disabled={!canSubmit}
              onPress={submit}
              style={({ pressed }) => [
                styles.submit,
                !canSubmit ? styles.submitDisabled : null,
                pressed ? styles.submitPressed : null,
              ]}
            >
              <Text style={styles.submitText}>Search</Text>
            </Pressable>
          </View>
        </PageHeader>
        <View style={styles.inset}>
          {submitted.length === 0 ? (
            <Text style={styles.help}>
              Search stories and narratives by topic, place or person.
            </Text>
          ) : null}
          {search.isPending && submitted ? <LoadingView label="Searching" /> : null}
          {search.isError ? (
            <MessageView
              detail="Check your connection, then try your search again."
              title="Search is unavailable"
              action={{ label: 'Try again', onPress: search.refetch }}
            />
          ) : null}
        </View>
        {search.data ? (
          <SearchResults now={new Date(search.dataUpdatedAt).toISOString()} results={search.data} />
        ) : null}
      </ScrollView>
    </Screen>
  )
}

function SearchResults({ now, results }: { now: string; results: SearchResponse }) {
  const styles = createStyles(useTokens())
  const uiStyles = useUiStyles()
  if (results.hits.length === 0) {
    return (
      <View style={styles.inset}>
        <MessageView
          detail="Try a different topic, place or name."
          title={`No results for “${results.query}”`}
        />
      </View>
    )
  }
  return (
    <>
      <Text accessibilityLiveRegion="polite" style={[uiStyles.eyebrow, styles.count]}>
        {plural(results.hits.length, 'result')} ·{' '}
        {results.mode === 'hybrid' ? 'semantic and keyword' : 'keyword'} search
      </Text>
      {results.hits.map((hit) => (
        <SearchResult hit={hit} key={`${hit.type}-${hit.id}`} now={now} />
      ))}
    </>
  )
}

function SearchResult({ hit, now }: { hit: SearchHit; now: string }) {
  const t = useTokens()
  const router = useRouter()
  if (hit.type === 'story') {
    const publishers = hit.publisherNames.slice(0, 3).join(' · ')
    return (
      <EditorialRow
        aside={shortRelative(hit.lastUpdatedAt, new Date(now))}
        hint="Opens this story"
        ink={deskColors(hit.desk).ink}
        kicker={hit.desk ? DESK_LABELS[hit.desk] : 'Story'}
        meta={`${plural(hit.sourceCount, 'report')}${publishers ? ` · ${publishers}` : ''}`}
        onPress={() => router.push(`/stories/${hit.slug}`)}
        summary={hit.summary}
        swatch={deskColors(hit.desk).fill}
        title={hit.title}
      />
    )
  }
  return (
    <EditorialRow
      aside={shortRelative(hit.updatedAt, new Date(now))}
      hint="Opens this narrative"
      kicker="Narrative"
      meta={plural(hit.storyCount, 'story', 'stories')}
      onPress={() => router.push(`/narratives/${hit.slug}`)}
      summary={hit.description}
      swatch={t.color.borderStrong}
      title={hit.title}
    />
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    inset: { marginHorizontal: t.space[4] },
    searchRow: { flexDirection: 'row', marginTop: t.space[3] },
    input: { flex: 1 },
    submit: {
      alignItems: 'center',
      backgroundColor: t.color.text,
      justifyContent: 'center',
      minWidth: 88,
      paddingHorizontal: t.space[3],
    },
    submitDisabled: { opacity: 0.45 },
    submitPressed: { opacity: 0.72 },
    submitText: { color: t.color.canvas, fontFamily: t.font.bold, fontSize: t.type.body },
    help: {
      color: t.color.textMuted,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
      marginTop: t.space[4],
    },
    count: { marginHorizontal: t.space[4], marginTop: t.space[5] },
  })
