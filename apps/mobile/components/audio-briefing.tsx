import { audioClock, nextPlaybackRate, plural } from '@dn/domain'
import Feather from '@expo/vector-icons/Feather'
import { useAudioPlaylistStatus } from 'expo-audio'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { type Tokens, useTokens } from '../lib/theme'
import { type BriefingStage, useAudioBriefing } from './audio-briefing-provider'

const STAGES: BriefingStage[] = ['selecting', 'writing', 'recording']
const STAGE_STATUS: Record<BriefingStage, string> = {
  selecting: 'Choosing stories…',
  writing: 'Writing the script…',
  recording: 'Recording voice…',
}
const STEP_SUFFIX = { done: ', done', active: ', in progress', todo: '' }

export function AudioBriefing({ available }: { available: boolean }) {
  const t = useTokens()
  const styles = createStyles(t)
  const router = useRouter()
  const {
    playlist,
    durations,
    waiting,
    result,
    transcript,
    pending,
    error,
    stage,
    selected,
    generate,
    cancel,
    play,
    pause,
    seek,
  } = useAudioBriefing()
  const stageIndex = STAGES.indexOf(stage)
  const status = useAudioPlaylistStatus(playlist)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [rate, setRate] = useState(1)
  const playing = status.playing || waiting
  const stories = result?.stories ?? selected ?? []
  // The whole briefing so far: earlier paragraphs plus the time within the current one.
  const duration = durations.reduce((sum, length) => sum + length, 0)
  const start = durations.slice(0, status.currentIndex).reduce((sum, length) => sum + length, 0)
  const current = Number.isFinite(status.currentTime) ? Math.max(0, status.currentTime) : 0
  const position = waiting ? duration : Math.min(start + current, duration)
  const progress = duration ? position / duration : 0
  function changeRate() {
    const next = nextPlaybackRate(rate)
    playlist.playbackRate = next
    setRate(next)
  }
  const preparation = (
    <View style={styles.preparation}>
      <Text accessibilityLiveRegion="polite" style={styles.subhead}>
        {/* Playback caught up with the recording and resumes when the next part arrives. */}
        {waiting ? 'Recording the next part…' : STAGE_STATUS[stage]}
      </Text>
      <Pressable accessibilityRole="button" onPress={cancel} style={styles.inlineAction}>
        <Text style={styles.actionText}>Cancel</Text>
      </Pressable>
    </View>
  )
  return (
    <View style={styles.panel}>
      <View style={styles.topRow}>
        {durations.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pause briefing' : 'Play briefing'}
            onPress={() => (playing ? pause() : void play())}
            style={({ pressed }) => [styles.play, pressed && styles.pressed]}
          >
            <Feather name={playing ? 'pause' : 'play'} size={24} color={t.color.accentContrast} />
          </Pressable>
        ) : (
          <View aria-hidden style={styles.placeholder}>
            <Feather name="headphones" size={22} color={t.color.bandText} />
          </View>
        )}
        <View style={styles.heading}>
          <View style={styles.headingRow}>
            <Text style={styles.title}>Listen to your briefing</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Audio settings"
              onPress={() => router.push('/account/audio', { withAnchor: true })}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="settings" size={19} color={t.color.bandText} />
            </Pressable>
          </View>
          <View style={styles.headingRow}>
            <Text style={styles.beta}>Beta</Text>
            <Text style={styles.subhead}>
              {durations.length
                ? `${plural(stories.length, 'story', 'stories')} from your feed`
                : available
                  ? 'Your top stories, read aloud.'
                  : 'No recent stories with summaries yet.'}
            </Text>
          </View>
        </View>
      </View>

      {durations.length ? (
        <>
          <View
            accessible
            accessibilityLabel={`Playback position ${audioClock(position)} of ${audioClock(duration)}`}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: duration || 1, now: position }}
            style={styles.progressTrack}
          >
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={styles.times}>
            <Text style={styles.time}>{audioClock(position)}</Text>
            <Text style={styles.time}>{audioClock(duration)}</Text>
          </View>
          <View style={styles.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back 15 seconds"
              disabled={!duration}
              onPress={() => seek(Math.max(0, position - 15))}
              style={({ pressed }) => [styles.smallControl, pressed && styles.pressed]}
            >
              <Text style={styles.controlText}>−15s</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Playback speed ${rate} times. Change speed`}
              onPress={changeRate}
              style={({ pressed }) => [styles.smallControl, pressed && styles.pressed]}
            >
              <Text style={styles.controlText}>{rate}×</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go forward 15 seconds"
              disabled={!duration}
              onPress={() => seek(Math.min(duration, position + 15))}
              style={({ pressed }) => [styles.smallControl, pressed && styles.pressed]}
            >
              <Text style={styles.controlText}>+15s</Text>
            </Pressable>
            {pending ? preparation : null}
          </View>
        </>
      ) : null}

      {/* Until the first paragraph plays; then the status and Cancel move to the controls row. */}
      {pending && !durations.length ? (
        <>
          <View style={styles.steps}>
            {[
              selected ? `Picked ${plural(selected.length, 'story', 'stories')}` : 'Choose stories',
              'Write the script',
              'Recording voice',
            ].map((label, index) => {
              let state: keyof typeof STEP_SUFFIX = 'todo'
              if (index < stageIndex) state = 'done'
              else if (index === stageIndex) state = 'active'
              return (
                <View
                  key={label}
                  accessible
                  accessibilityLabel={`${label}${STEP_SUFFIX[state]}`}
                  style={styles.step}
                >
                  <View
                    style={[
                      styles.stepBar,
                      state === 'done' && styles.stepBarDone,
                      state === 'active' && styles.stepBarActive,
                    ]}
                  />
                  <Text style={[styles.stepLabel, state === 'active' && styles.stepLabelActive]}>
                    {label}
                  </Text>
                </View>
              )
            })}
          </View>
          {preparation}
        </>
      ) : null}
      <View style={styles.footer}>
        {durations.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: detailsOpen }}
            onPress={() => setDetailsOpen(!detailsOpen)}
            style={({ pressed }) => [styles.detailsButton, pressed && styles.pressed]}
          >
            <Text style={styles.controlText}>Details</Text>
            <Feather
              name={detailsOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={t.color.bandText}
            />
          </Pressable>
        ) : null}
        {pending ? null : (
          <Pressable
            accessibilityRole="button"
            disabled={!available}
            onPress={() => void generate()}
            style={({ pressed }) => [
              result ? styles.inlineAction : styles.prepareButton,
              pressed && styles.pressed,
              !available && styles.disabled,
            ]}
          >
            <Text style={result ? styles.actionText : styles.prepareText}>
              {result ? 'New briefing' : 'Prepare audio briefing'}
            </Text>
          </Pressable>
        )}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {durations.length && detailsOpen ? (
        <View style={styles.details}>
          {result?.transcript || transcript ? (
            <>
              <Text accessibilityRole="header" style={styles.detailsHeading}>
                Transcript
              </Text>
              <Text selectable style={styles.transcript}>
                {result?.transcript || transcript}
              </Text>
            </>
          ) : null}
          <Text accessibilityRole="header" style={styles.detailsHeading}>
            Stories in this briefing
          </Text>
          {stories.map((story, index) => (
            <Pressable
              key={story.slug}
              accessibilityRole="link"
              accessibilityLabel={`Open ${story.title}`}
              onPress={() => router.push(`/stories/${story.slug}`)}
              style={({ pressed }) => [styles.story, pressed && styles.pressed]}
            >
              <Text style={styles.storyNumber}>{String(index + 1).padStart(2, '0')}</Text>
              <Text style={styles.storyTitle}>{story.title}</Text>
              <Feather name="arrow-up-right" size={17} color={t.color.bandMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    panel: { gap: t.space[2], paddingTop: t.space[4] },
    topRow: { alignItems: 'flex-start', flexDirection: 'row', gap: t.space[3] },
    play: {
      alignItems: 'center',
      backgroundColor: t.color.accent,
      height: 56,
      justifyContent: 'center',
      width: 56,
    },
    placeholder: {
      alignItems: 'center',
      borderColor: t.color.bandMuted,
      borderWidth: 1,
      height: 56,
      justifyContent: 'center',
      width: 56,
    },
    // As tall as the icon box, so the badge sits on its bottom edge.
    heading: { flex: 1, gap: t.space[1], justifyContent: 'space-between', minHeight: 56 },
    headingRow: { alignItems: 'center', flexDirection: 'row', gap: t.space[2] },
    title: {
      color: t.color.bandText,
      fontFamily: t.font.bold,
      fontSize: t.type.bodyLarge,
      flex: 1,
    },
    beta: {
      borderColor: t.color.bandMuted,
      borderWidth: 1,
      color: t.color.bandText,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      paddingHorizontal: t.space[1],
    },
    subhead: {
      color: t.color.bandMuted,
      fontFamily: t.font.regular,
      flex: 1,
      fontSize: t.type.meta,
      lineHeight: 19,
    },
    // Negative margins keep the 44px tap target without pushing the subhead down,
    // so the gear centres on the title line.
    iconButton: {
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: -t.space[2],
      minHeight: t.size.tap,
      minWidth: t.size.tap,
    },
    steps: { flexDirection: 'row', gap: t.space[1], marginTop: t.space[2] },
    step: { flex: 1, gap: t.space[2] },
    stepBar: { borderColor: t.color.bandMuted, borderWidth: 1, height: 6 },
    stepBarDone: { backgroundColor: t.color.bandText, borderColor: t.color.bandText },
    stepBarActive: { backgroundColor: t.color.accent, borderColor: t.color.accent },
    stepLabel: {
      color: t.color.bandMuted,
      fontFamily: t.font.regular,
      fontSize: t.type.meta,
      paddingRight: t.space[2],
    },
    stepLabelActive: { color: t.color.bandText, fontFamily: t.font.bold },
    progressTrack: { backgroundColor: t.color.bandMuted, height: 4, marginTop: t.space[3] },
    progressFill: { backgroundColor: t.color.accent, height: '100%' },
    times: { flexDirection: 'row', justifyContent: 'space-between' },
    time: {
      color: t.color.bandMuted,
      fontFamily: t.font.medium,
      fontSize: t.type.meta,
      fontVariant: ['tabular-nums'],
    },
    controls: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1] },
    smallControl: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: t.size.tap,
      minWidth: t.size.tap,
    },
    controlText: { color: t.color.bandText, fontFamily: t.font.bold, fontSize: t.type.meta },
    detailsButton: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      flexDirection: 'row',
      gap: t.space[1],
      minHeight: t.size.tap,
    },
    preparation: {
      alignItems: 'center',
      flexDirection: 'row',
      flexGrow: 1,
      gap: t.space[3],
      justifyContent: 'space-between',
    },
    prepareButton: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      backgroundColor: t.color.accent,
      justifyContent: 'center',
      minHeight: t.size.tap,
      paddingHorizontal: t.space[4],
      marginTop: t.space[2],
    },
    prepareText: { color: t.color.accentContrast, fontFamily: t.font.bold, fontSize: t.type.body },
    inlineAction: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: t.size.tap },
    actionText: {
      color: t.color.bandText,
      fontFamily: t.font.semibold,
      fontSize: t.type.meta,
      textDecorationLine: 'underline',
    },
    footer: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    details: {
      borderTopColor: t.color.bandMuted,
      borderTopWidth: StyleSheet.hairlineWidth,
      gap: t.space[3],
      marginTop: t.space[2],
      paddingTop: t.space[4],
    },
    detailsHeading: { color: t.color.bandText, fontFamily: t.font.bold, fontSize: t.type.body },
    transcript: {
      color: t.color.bandText,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 24,
    },
    story: {
      alignItems: 'center',
      borderTopColor: t.color.bandMuted,
      borderTopWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      gap: t.space[3],
      minHeight: t.size.tap,
      paddingVertical: t.space[2],
    },
    storyNumber: {
      color: t.color.bandMuted,
      fontFamily: t.font.bold,
      fontSize: t.type.meta,
      fontVariant: ['tabular-nums'],
    },
    storyTitle: {
      color: t.color.bandText,
      flex: 1,
      fontFamily: t.font.semibold,
      fontSize: t.type.body,
      lineHeight: 22,
    },
    error: { color: t.color.bandText, fontFamily: t.font.medium, fontSize: t.type.meta },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.45 },
  })
