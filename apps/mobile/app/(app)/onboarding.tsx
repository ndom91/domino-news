import { groupByHomeRegion } from '@dn/domain'
import { savePreferencesMutation, setFollowMutation } from '@dn/queries'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ChipPicker, FeedPicks } from '../../components/feed-picks'
import {
  Button,
  LoadingView,
  MessageView,
  QueryScreen,
  Screen,
  useUiStyles,
} from '../../components/ui'
import { api, queries } from '../../lib/api'
import { type Tokens, useTokens } from '../../lib/theme'

const STEPS = [
  {
    title: 'Where do you follow the news?',
    text: 'Stories about these regions lead your front page and rank higher in For You.',
  },
  {
    title: 'What do you want more of?',
    text: 'Pick broad desks, specific topics, or both. You can change these any time on your account page.',
  },
  {
    title: 'Follow a few publishers',
    text: 'Stories they cover rank higher in For You. Nothing else is hidden.',
  },
] as const

/** First-run setup: every step is optional and each selection saves as it is made. */
export default function OnboardingScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const uiStyles = useUiStyles()
  const router = useRouter()
  const queryClient = useQueryClient()
  const preferences = useQuery(queries.preferences())
  const save = useMutation(savePreferencesMutation(api, queryClient))
  const [step, setStep] = useState(0)

  const current = STEPS[step] ?? STEPS[0]
  const last = step === STEPS.length - 1

  function finish() {
    save.mutate({ onboarded: true }, { onSuccess: () => router.replace('/for-you') })
  }

  return (
    <QueryScreen
      loading="Preparing onboarding"
      query={preferences}
      title="Onboarding is unavailable"
      top
    >
      {(values) => (
        <Screen top>
          <ScrollView contentContainerStyle={uiStyles.content}>
            <View style={styles.masthead}>
              <Text style={styles.step}>
                Step {step + 1} of {STEPS.length}
              </Text>
              <Text style={styles.title}>{current.title}</Text>
              <Text style={styles.intro}>{current.text}</Text>
            </View>

            <View style={styles.picker}>
              {step === 0 ? (
                <FeedPicks
                  disabled={save.isPending}
                  onChange={(update) => save.mutate(update)}
                  sections={['regions']}
                  values={values}
                />
              ) : null}
              {step === 1 ? (
                <FeedPicks
                  disabled={save.isPending}
                  onChange={(update) => save.mutate(update)}
                  sections={['desks', 'topics']}
                  values={values}
                />
              ) : null}
              {step === 2 ? <PublisherPicker /> : null}
            </View>

            {save.isError ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                Your choices could not be saved. Try again.
              </Text>
            ) : null}

            <View style={styles.actions}>
              {step > 0 ? (
                <Button disabled={save.isPending} onPress={() => setStep(step - 1)} tone="light">
                  Back
                </Button>
              ) : null}
              {last ? (
                <Button disabled={save.isPending} onPress={finish}>
                  Show my feed
                </Button>
              ) : (
                <Button disabled={save.isPending} onPress={() => setStep(step + 1)}>
                  Next
                </Button>
              )}
              <Button disabled={save.isPending} onPress={finish} tone="light">
                Skip for now
              </Button>
            </View>
          </ScrollView>
        </Screen>
      )}
    </QueryScreen>
  )
}

/** Newsroom publishers, grouped by their home region. Official sources are not followable here. */
function PublisherPicker() {
  const t = useTokens()
  const styles = createStyles(t)
  const queryClient = useQueryClient()
  const publishers = useQuery(queries.publishers())
  const follows = useQuery(queries.follows())
  const save = useMutation(setFollowMutation(api, queryClient))

  if (publishers.isPending || follows.isPending) {
    return (
      <View style={styles.publisherLoading}>
        <LoadingView label="Loading publishers" />
      </View>
    )
  }
  if (publishers.isError || follows.isError) {
    return (
      <MessageView
        detail="You can follow publishers later from their pages."
        title="Publishers could not be loaded"
      />
    )
  }

  const followed = new Set(
    follows.data.items
      .filter((follow) => follow.targetType === 'publisher')
      .map((follow) => follow.id),
  )
  const newsrooms = publishers.data.items
    .filter((publisher) => publisher.kind === 'newsroom')
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <View style={styles.publisherGroups}>
      {groupByHomeRegion(newsrooms).map(({ region, label, items: groupedPublishers }) => (
        <ChipPicker
          disabled={save.isPending}
          key={region}
          label={label}
          onToggle={(id) =>
            save.mutate({ targetType: 'publisher', targetId: id, follow: !followed.has(id) })
          }
          options={groupedPublishers.map((publisher) => publisher.id)}
          selected={[...followed]}
          titleFor={(id) => groupedPublishers.find((publisher) => publisher.id === id)?.name ?? id}
        />
      ))}
      {save.isError ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          Your follows could not be saved. Try again.
        </Text>
      ) : null}
    </View>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    masthead: {
      backgroundColor: t.color.band,
      gap: t.space[3],
      margin: -t.space[4],
      padding: t.space[5],
    },
    step: {
      color: t.color.bandMuted,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      letterSpacing: 1,
      textTransform: 'uppercase',
    },
    title: {
      color: t.color.bandText,
      fontFamily: t.font.condensed,
      fontSize: 44,
      lineHeight: 52,
      letterSpacing: -0.8,
    },
    intro: {
      color: t.color.bandText,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
    picker: { marginTop: t.space[8] },
    publisherLoading: { minHeight: 180 },
    publisherGroups: { gap: t.space[5] },
    actions: {
      borderTopColor: t.color.rule,
      borderTopWidth: 2,
      gap: t.space[3],
      marginTop: t.space[10],
      paddingTop: t.space[5],
    },
    error: {
      color: t.color.error,
      fontFamily: t.font.medium,
      fontSize: t.type.body,
      marginTop: t.space[4],
    },
  })
