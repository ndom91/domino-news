import { concatWav, wavDuration } from '@dn/domain'
import type { AudioBriefingChunk, AudioBriefingResult } from '@dn/schemas'
import { useEffect, useRef, useState } from 'react'

const decode = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))

export function useAudioBriefing() {
  // One chunk per spoken paragraph, playable as soon as it arrives.
  const [chunks, setChunks] = useState<{ url: string; duration: number }[]>([])
  // Set once every paragraph is recorded; `download` is the whole briefing as one WAV.
  const [briefing, setBriefing] = useState<{
    download: string
    transcript: string
    stories: { title: string; slug: string }[]
  } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [stage, setStage] = useState<'selecting' | 'writing' | 'recording'>('selecting')
  const [selected, setSelected] = useState<{ title: string; slug: string }[] | null>(null)
  const controller = useRef<AbortController | null>(null)
  const recorded = useRef<Uint8Array[]>([])
  const urls = useRef<string[]>([])

  function addUrl(bytes: Uint8Array, contentType: string) {
    const url = URL.createObjectURL(
      new Blob([bytes as Uint8Array<ArrayBuffer>], { type: contentType }),
    )
    urls.current.push(url)
    return url
  }

  function addChunk(bytes: Uint8Array, contentType: string) {
    recorded.current.push(bytes)
    const url = addUrl(bytes, contentType)
    setChunks((current) => [...current, { url, duration: wavDuration(bytes) }])
  }

  function reset() {
    for (const url of urls.current) URL.revokeObjectURL(url)
    urls.current = []
    recorded.current = []
    setChunks([])
    setBriefing(null)
  }

  // Leaving only detaches: the server keeps preparing, and the next visit picks it up.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount
  useEffect(() => {
    void run('GET')
    return () => {
      controller.current?.abort()
      for (const url of urls.current) URL.revokeObjectURL(url)
    }
  }, [])

  // POST starts a briefing (or joins the one in progress); GET resumes one if there is any.
  async function run(method: 'GET' | 'POST') {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    reset()
    if (method === 'POST') setPending(true)
    setError('')
    setStage('selecting')
    setSelected(null)
    try {
      const response = await fetch('/api/v1/briefing/audio-prototype?chunks=1', {
        method,
        headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' },
        body:
          method === 'POST'
            ? JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
            : undefined,
        signal: abort.signal,
      })
      if (method === 'GET') {
        if (response.status === 404) return
        setPending(true)
      }
      if (!response.ok) {
        const body = await response.json()
        throw new Error(body.error?.message || 'Could not prepare your audio briefing.')
      }
      let data: Omit<AudioBriefingResult, 'audio'> & { audio?: string }
      if (response.headers.get('content-type')?.includes('application/x-ndjson')) {
        if (!response.body) throw new Error('Could not read the briefing response.')
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = ''
        let result: typeof data | undefined
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          buffer += chunk.value
          let newline = buffer.indexOf('\n')
          while (newline !== -1) {
            const event = JSON.parse(buffer.slice(0, newline))
            buffer = buffer.slice(newline + 1)
            if (event.type === 'selected') setSelected(event.stories)
            else if (
              event.type === 'stage' &&
              (event.stage === 'writing' || event.stage === 'recording')
            )
              setStage(event.stage)
            else if (event.type === 'audio') {
              const { index, audio, contentType } = event as AudioBriefingChunk
              // Chunks arrive in order; ignore anything out of step.
              if (index === recorded.current.length) addChunk(decode(audio), contentType)
            } else if (event.type === 'result') result = event
            else if (event.type === 'error')
              throw new Error(event.message || 'Could not prepare your briefing.')
            newline = buffer.indexOf('\n')
          }
        }
        if (buffer.trim() || !result)
          throw new Error('The briefing response was incomplete. Please try again.')
        data = result
      } else {
        data = (await response.json()) as AudioBriefingResult
      }
      // A server without chunk support sends the whole briefing in the result.
      if (data.audio && !recorded.current.length) addChunk(decode(data.audio), data.contentType)
      if (!recorded.current.length) throw new Error('The briefing has no audio. Please try again.')
      setBriefing({
        transcript: data.transcript,
        stories: data.stories,
        download:
          recorded.current.length === 1
            ? (urls.current[0] as string)
            : addUrl(concatWav(recorded.current), data.contentType),
      })
    } catch (err) {
      if (!abort.signal.aborted) {
        abort.abort()
        reset()
        setError(err instanceof Error ? err.message : 'Could not prepare your audio briefing.')
      }
    } finally {
      if (controller.current === abort) {
        controller.current = null
        setPending(false)
      }
    }
  }

  return {
    chunks,
    briefing,
    pending,
    error,
    stage,
    selected,
    generate: () => run('POST'),
    cancel: () => {
      controller.current?.abort()
      reset()
      void fetch('/api/v1/briefing/audio-prototype/cancel', { method: 'POST' })
    },
  }
}
