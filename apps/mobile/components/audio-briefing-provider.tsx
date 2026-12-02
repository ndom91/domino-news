import { ApiError } from '@dn/api-client'
import { wavDuration } from '@dn/domain'
import {
  type AudioBriefingChunk,
  type AudioBriefingResult,
  audioBriefingChunkSchema,
  audioBriefingStreamResultSchema,
} from '@dn/schemas'
import { fetch } from 'expo/fetch'
import { type AudioPlaylistStatus, setAudioModeAsync, useAudioPlaylist } from 'expo-audio'
import * as FileSystem from 'expo-file-system/legacy'
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { authClient } from '../lib/auth-client'
import { apiUrl } from '../lib/config'

type Result = Pick<AudioBriefingResult, 'transcript' | 'stories'>
type StreamResult = Result & { audio?: string; contentType: string }
export type BriefingStage = 'selecting' | 'writing' | 'recording'
type Story = AudioBriefingResult['stories'][number]

// Until the first paragraph arrives: 120s for the script and 180s for its speech, plus transfer.
const FIRST_AUDIO_TIMEOUT_MS = 330_000

const decode = (base64: string) => {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

// The end of the last queued paragraph. Android never sets didJustFinish for a playlist,
// so a stopped player at the end of its last track counts too.
const atEnd = (status: AudioPlaylistStatus) =>
  status.currentIndex >= status.trackCount - 1 &&
  (status.didJustFinish ||
    (!status.playing && status.duration > 0 && status.currentTime >= status.duration - 0.25))

/**
 * Streams the briefing as NDJSON so the reader sees each stage and hears each paragraph as soon
 * as it is recorded. React Native's built-in fetch can't read a body incrementally; expo/fetch can.
 */
async function streamBriefing(
  method: 'GET' | 'POST',
  signal: AbortSignal,
  onStage: (stage: BriefingStage, transcript?: string) => void,
  onSelected: (stories: Story[]) => void,
  onFound: () => void,
  onChunk: (chunk: AudioBriefingChunk) => Promise<void>,
): Promise<StreamResult | null> {
  const cookie = await authClient.getCookie()
  let response: Awaited<ReturnType<typeof fetch>>
  try {
    response = await fetch(`${apiUrl}/api/v1/briefing/audio-prototype?chunks=1`, {
      method,
      headers: {
        accept: 'application/x-ndjson',
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
      body:
        method === 'POST'
          ? JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
          : undefined,
      credentials: 'omit',
      signal,
    })
  } catch (error) {
    throw new ApiError(0, 'network', String(error))
  }
  // GET finds nothing when no briefing is being prepared or was just finished.
  if (method === 'GET' && response.status === 404) return null
  onFound()
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error?.message || 'Could not prepare your briefing.')
  }
  if (!response.body) throw new Error('Could not read the briefing response.')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let result: StreamResult | undefined
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) break
    buffer += chunk.value
    let newline = buffer.indexOf('\n')
    while (newline !== -1) {
      const event = JSON.parse(buffer.slice(0, newline))
      buffer = buffer.slice(newline + 1)
      if (event.type === 'selected') onSelected(event.stories)
      else if (event.type === 'stage' && (event.stage === 'writing' || event.stage === 'recording'))
        onStage(event.stage, typeof event.transcript === 'string' ? event.transcript : undefined)
      else if (event.type === 'audio') await onChunk(audioBriefingChunkSchema.parse(event))
      else if (event.type === 'result') result = audioBriefingStreamResultSchema.parse(event)
      else if (event.type === 'error')
        throw new Error(event.message || 'Could not prepare your briefing.')
      newline = buffer.indexOf('\n')
    }
  }
  if (buffer.trim() || !result)
    throw new Error('The briefing response was incomplete. Please try again.')
  return result
}

function useBriefingPlayer() {
  // One track per spoken paragraph; the native queue moves to the next one even when locked.
  const playlist = useAudioPlaylist({ loop: 'none' })
  const [durations, setDurations] = useState<number[]>([])
  const [result, setResult] = useState<Result | null>(null)
  // The script, sent before recording starts; `result` repeats it at the end.
  const [transcript, setTranscript] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [stage, setStage] = useState<BriefingStage>('selecting')
  const [selected, setSelected] = useState<Story[] | null>(null)
  // Played everything recorded so far; continue when the next paragraph arrives.
  const [waiting, setWaiting] = useState(false)
  const waitingRef = useRef(false)
  const ended = useRef(false)
  // No more paragraphs are coming for the briefing in the playlist.
  const complete = useRef(true)
  const controller = useRef<AbortController | null>(null)
  const files = useRef<string[]>([])
  const mounted = useRef(false)

  function wait(next: boolean) {
    waitingRef.current = next
    if (mounted.current) setWaiting(next)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: wait only touches a ref and state
  useEffect(() => {
    mounted.current = true
    const subscription = playlist.addListener('playlistStatusUpdate', (status) => {
      const end = atEnd(status)
      if (end && !ended.current && !complete.current) wait(true)
      ended.current = end
    })
    return () => {
      mounted.current = false
      subscription.remove()
      controller.current?.abort()
      for (const file of files.current)
        void FileSystem.deleteAsync(file, { idempotent: true }).catch(console.warn)
    }
  }, [playlist])

  // Leaving or closing the app only detaches: the server keeps preparing it for the next open.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount
  useEffect(() => {
    void run('GET')
  }, [])

  function clearAudio() {
    playlist.pause()
    playlist.clearLockScreenControls()
    playlist.clear()
    for (const file of files.current)
      void FileSystem.deleteAsync(file, { idempotent: true }).catch(console.warn)
    files.current = []
    ended.current = false
    wait(false)
    if (mounted.current) {
      setDurations([])
      setResult(null)
      setTranscript('')
    }
  }

  // POST starts a briefing (or joins the one in progress); GET resumes one if there is any.
  async function run(method: 'GET' | 'POST') {
    if (controller.current) return
    const abort = new AbortController()
    controller.current = abort
    if (method === 'POST') setPending(true)
    setError('')
    setStage('selecting')
    setSelected(null)
    let timedOut = false
    let script = ''
    const timer = setTimeout(() => {
      timedOut = true
      cancel()
    }, FIRST_AUDIO_TIMEOUT_MS)

    async function addChunk({ index, audio }: Pick<AudioBriefingChunk, 'index' | 'audio'>) {
      clearTimeout(timer)
      // The first paragraph of this run replaces the previous briefing.
      if (index === 0) {
        clearAudio()
        complete.current = false
        // Shown with this briefing's first paragraph, not over the previous briefing.
        if (mounted.current) setTranscript(script)
      }
      // Paragraphs arrive in order; ignore anything out of step.
      if (index !== files.current.length) return
      if (!FileSystem.cacheDirectory) throw new Error('Audio storage is unavailable.')
      const path = `${FileSystem.cacheDirectory}briefing-${Date.now()}-${index}.wav`
      await FileSystem.writeAsStringAsync(path, audio, {
        encoding: FileSystem.EncodingType.Base64,
      })
      if (abort.signal.aborted) {
        void FileSystem.deleteAsync(path, { idempotent: true }).catch(console.warn)
        return
      }
      files.current.push(path)
      playlist.add({ uri: path })
      const duration = wavDuration(decode(audio))
      if (mounted.current) setDurations((current) => [...current, duration])
      if (waitingRef.current) {
        wait(false)
        playlist.skipTo(index)
        playlist.play()
      } else if (index === 0 && method === 'POST') {
        // A briefing the reader just asked for starts by itself; one found on app open waits for Play.
        void play()
      }
    }

    try {
      const briefing = await streamBriefing(
        method,
        abort.signal,
        (next, text) => {
          if (text) script = text
          if (mounted.current) setStage(next)
        },
        (stories) => mounted.current && setSelected(stories),
        () => mounted.current && setPending(true),
        addChunk,
      )
      if (!briefing) return
      // A server without chunk support sends the whole briefing in the result.
      if (briefing.audio && !files.current.length)
        await addChunk({ index: 0, audio: briefing.audio })
      if (!files.current.length) throw new Error('The briefing has no audio. Please try again.')
      if (mounted.current) setResult({ transcript: briefing.transcript, stories: briefing.stories })
    } catch (err) {
      if (timedOut && mounted.current)
        setError('Preparing your briefing took too long. Please try again.')
      else if (!abort.signal.aborted && mounted.current) setError(preparationError(err))
    } finally {
      clearTimeout(timer)
      complete.current = true
      wait(false)
      controller.current = null
      if (mounted.current) setPending(false)
    }
  }

  function cancel() {
    controller.current?.abort()
    clearAudio()
    void (async () => {
      const cookie = await authClient.getCookie()
      await fetch(`${apiUrl}/api/v1/briefing/audio-prototype/cancel`, {
        method: 'POST',
        headers: cookie ? { cookie } : {},
        credentials: 'omit',
      })
    })().catch(console.warn)
  }

  async function play() {
    // Played everything so far: carry on when the next paragraph arrives.
    if (ended.current && !complete.current) return wait(true)
    try {
      setError('')
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      })
      if (!mounted.current) return
      // At the very end, play from the start again.
      if (ended.current) playlist.skipTo(0)
      playlist.setActiveForLockScreen(
        true,
        { title: 'Your audio briefing', artist: 'Domino Wire' },
        { showSeekBackward: true, showSeekForward: true },
      )
      playlist.play()
    } catch (err) {
      if (mounted.current)
        setError(err instanceof Error ? err.message : 'Could not play your briefing. Try again.')
    }
  }

  function pause() {
    wait(false)
    playlist.pause()
  }

  // Seeks within the whole briefing, crossing paragraphs when needed.
  function seek(target: number) {
    let start = 0
    let index = 0
    while (index + 1 < durations.length && start + (durations[index] ?? 0) <= target) {
      start += durations[index] ?? 0
      index++
    }
    const offset = Math.max(0, Math.min(target - start, durations[index] ?? 0))
    if (index !== playlist.currentIndex || ended.current) playlist.skipTo(index)
    void playlist.seekTo(offset)
    if (waitingRef.current) {
      wait(false)
      playlist.play()
    }
  }

  const generate = () => run('POST')
  return {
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
  }
}

// API errors carry a message for the reader; a failed connection only carries the platform's.
function preparationError(error: unknown): string {
  if (error instanceof ApiError && error.code === 'network') {
    return 'Could not reach Domino Wire. Check your connection and try again.'
  }
  return error instanceof Error ? error.message : 'Could not prepare your briefing.'
}

const AudioBriefingContext = createContext<ReturnType<typeof useBriefingPlayer> | null>(null)

export function AudioBriefingProvider({ children }: { children: ReactNode }) {
  const value = useBriefingPlayer()
  return <AudioBriefingContext.Provider value={value}>{children}</AudioBriefingContext.Provider>
}

export function useAudioBriefing() {
  const value = useContext(AudioBriefingContext)
  if (!value) throw new Error('AudioBriefingProvider is missing')
  return value
}
