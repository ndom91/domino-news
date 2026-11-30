import { audioClock, nextPlaybackRate, plural } from '@dn/domain'
import { CaretDownIcon, DownloadSimpleIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'

export function AudioPlayer({
  chunks,
  complete,
  downloadUrl,
  storyCount,
  transcriptOpen,
  onToggleTranscript,
}: {
  // The briefing in spoken paragraphs, played back to back. More arrive until `complete`.
  chunks: { url: string; duration: number }[]
  complete: boolean
  downloadUrl?: string
  storyCount: number
  transcriptOpen: boolean
  onToggleTranscript: () => void
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const [index, setIndex] = useState(0)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  // Played everything recorded so far; continue when the next paragraph arrives.
  const [waiting, setWaiting] = useState(false)
  const [rate, setRate] = useState(1)
  const [error, setError] = useState('')
  // Where to start, and whether to play, once a newly selected chunk has loaded.
  const pendingLoad = useRef<{ time: number; play: boolean } | null>(null)

  // Each chunk's start within the whole briefing; the total is the length so far.
  let duration = 0
  const starts = chunks.map((chunk) => {
    const start = duration
    duration += chunk.duration
    return start
  })
  const position = (starts[index] ?? 0) + time

  async function play() {
    try {
      setError('')
      await audio.current?.play()
    } catch {
      setError('Audio could not be played. Try again or download the recording.')
    }
  }
  function load(next: number, at: number, resume: boolean) {
    const element = audio.current
    if (next === index) {
      if (element) element.currentTime = at
      setTime(at)
      if (resume && element?.paused) void play()
      return
    }
    pendingLoad.current = { time: at, play: resume }
    setIndex(next)
    setTime(at)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: resume only when a chunk arrives
  useEffect(() => {
    if (!waiting || index + 1 >= chunks.length) return
    setWaiting(false)
    load(index + 1, 0, true)
  }, [chunks.length])

  function toggle() {
    const element = audio.current
    if (!element) return
    if (waiting) return setWaiting(false)
    if (!element.paused) return element.pause()
    // At the very end, play from the start again.
    if (element.ended && complete && index === chunks.length - 1) return load(0, 0, true)
    void play()
  }
  function seek(target: number) {
    const at = Math.max(0, Math.min(duration, target))
    let next = 0
    while (next + 1 < chunks.length && (starts[next + 1] ?? Infinity) <= at) next++
    const resume = playing || waiting
    setWaiting(false)
    load(next, Math.min(at - (starts[next] ?? 0), chunks[next]?.duration ?? 0), resume)
  }
  function ended() {
    if (index + 1 < chunks.length) load(index + 1, 0, true)
    else if (!complete) setWaiting(true)
  }
  function changeRate() {
    const element = audio.current
    if (!element) return
    // defaultPlaybackRate survives loading the next chunk; playbackRate does not.
    element.defaultPlaybackRate = element.playbackRate = nextPlaybackRate(rate)
    setRate(element.playbackRate)
  }

  return (
    <div className="bg-band text-band-text">
      {/* biome-ignore lint/a11y/useMediaCaption: The full transcript is provided alongside the player. */}
      <audio
        ref={audio}
        preload="auto"
        src={chunks[index]?.url}
        aria-label="Your audio briefing"
        aria-details="audio-transcript"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={ended}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          const next = pendingLoad.current
          if (!next) return
          pendingLoad.current = null
          event.currentTarget.currentTime = next.time
          if (next.play) void play()
        }}
        onError={() => setError('Audio could not be loaded. Try preparing your briefing again.')}
      />
      <div className="audio-player-grid px-4 pt-4 md:px-5 md:pt-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing || waiting ? 'Pause briefing' : 'Play briefing'}
          className="audio-player-play grid size-16 place-items-center bg-accent text-accent-contrast md:size-tap"
        >
          {playing || waiting ? (
            <PauseIcon size={25} weight="fill" aria-hidden />
          ) : (
            <PlayIcon size={25} weight="fill" aria-hidden />
          )}
        </button>
        <div className="audio-player-heading min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="audio-briefing-title" className="type-headline text-band-text">
              Listen to your briefing
            </h2>
            <span className="border border-band-line px-2 py-0.5 type-label text-band-text">
              Beta
            </span>
            <span className="w-full text-sm text-band-muted md:w-auto">
              {plural(storyCount, 'story', 'stories')} from your feed
              {waiting ? ' · Recording the next part…' : ''}
            </span>
          </div>
        </div>
        <div className="audio-player-seek min-w-0">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step="0.1"
            value={Math.min(position, duration || 1)}
            disabled={!duration}
            aria-label="Seek audio briefing"
            aria-valuetext={`${audioClock(position)} of ${audioClock(duration)}`}
            onChange={(event) => seek(Number(event.target.value))}
            className="audio-seek"
            style={
              {
                '--seek-progress': `${duration ? Math.min(100, (position / duration) * 100) : 0}%`,
              } as CSSProperties
            }
          />
          <div
            className="-mt-2 flex justify-between text-sm font-bold text-band-muted tabular-nums md:hidden"
            aria-hidden="true"
          >
            <span>{audioClock(position)}</span>
            <span>{audioClock(duration)}</span>
          </div>
        </div>
        <span className="audio-player-time hidden text-right text-sm font-bold tabular-nums md:block">
          {audioClock(position)} / {audioClock(duration)}
        </span>
        <button
          type="button"
          aria-label="Go back 15 seconds"
          onClick={() => seek(position - 15)}
          disabled={!duration}
          className="audio-player-back min-h-tap min-w-tap px-2 text-sm font-bold md:border md:border-band-line"
        >
          −15s
        </button>
        <button
          type="button"
          aria-label={`Playback speed ${rate} times. Change speed`}
          onClick={changeRate}
          className="audio-player-speed min-h-tap min-w-tap px-2 text-sm font-bold md:border md:border-band-line"
        >
          {rate}×
        </button>
        <button
          type="button"
          aria-label="Go forward 15 seconds"
          onClick={() => seek(position + 15)}
          disabled={!duration}
          className="audio-player-forward min-h-tap min-w-tap px-2 text-sm font-bold md:border md:border-band-line"
        >
          +15s
        </button>
        <button
          type="button"
          aria-expanded={transcriptOpen}
          aria-controls="audio-transcript-panel"
          onClick={onToggleTranscript}
          className="audio-player-transcript inline-flex min-h-tap items-center justify-between gap-1.5 border-t border-band-line px-4 text-sm font-semibold md:border-2 md:border-band-text md:bg-band-text md:px-3 md:text-band"
        >
          <span>
            <span className="md:hidden">Transcript and stories</span>
            <span className="hidden md:inline">Transcript</span>
          </span>
          <CaretDownIcon
            size={14}
            weight="bold"
            aria-hidden
            className={`transition-transform duration-(--dn-duration-enter) ${transcriptOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {downloadUrl ? (
          <a
            href={downloadUrl}
            download="domino-briefing.wav"
            aria-label="Download audio"
            className="audio-player-download grid min-h-tap min-w-tap place-items-center md:hidden"
          >
            <DownloadSimpleIcon size={20} aria-hidden />
          </a>
        ) : null}
      </div>
      <p className="hidden px-5 pb-3 text-sm text-band-muted md:block">
        AI-generated audio digest. Check what you hear against the linked stories.
      </p>
      {error ? (
        <p role="alert" className="px-4 pb-3 text-sm text-band-text">
          {error}
        </p>
      ) : null}
    </div>
  )
}
