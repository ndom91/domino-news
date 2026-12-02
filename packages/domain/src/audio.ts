/** A playback position or length in seconds as "4:05"; "0:00" when it isn't known yet. */
export function audioClock(seconds: number): string {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`
}

const ORDINALS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
  'eleventh',
  'twelfth',
  'thirteenth',
  'fourteenth',
  'fifteenth',
  'sixteenth',
  'seventeenth',
  'eighteenth',
  'nineteenth',
  'twentieth',
  'twenty-first',
  'twenty-second',
  'twenty-third',
  'twenty-fourth',
  'twenty-fifth',
  'twenty-sixth',
  'twenty-seventh',
  'twenty-eighth',
  'twenty-ninth',
  'thirtieth',
  'thirty-first',
]

/**
 * Today's date as it should be spoken, e.g. "December second". Speech models read "December 2"
 * as "December two", so the day is written out. Throws a RangeError for an unknown time zone.
 */
export function spokenDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    month: 'long',
    day: 'numeric',
  }).formatToParts(date)
  const month = parts.find((part) => part.type === 'month')?.value
  const day = Number(parts.find((part) => part.type === 'day')?.value)
  return `${month} ${ORDINALS[day - 1]}`
}

const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 0.75]

/** The next playback speed in the cycle 1×, 1.25×, 1.5×, 2×, 0.75×, then back to 1×. */
export function nextPlaybackRate(rate: number): number {
  return PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(rate) + 1) % PLAYBACK_RATES.length] ?? 1
}

/**
 * Splits a spoken script into the paragraphs sent to the speech service one at a time.
 * A paragraph shorter than `minLength` joins the next one (and a short closing joins the one
 * before it), so the first request covers enough speech to play while the next one records.
 */
export function speechParagraphs(text: string, minLength = 300): string[] {
  const parts: string[] = []
  for (const paragraph of text.split(/\n\s*\n/)) {
    const trimmed = paragraph.trim()
    if (!trimmed) continue
    const previous = parts.at(-1)
    if (previous !== undefined && previous.length < minLength)
      parts[parts.length - 1] = `${previous}\n\n${trimmed}`
    else parts.push(trimmed)
  }
  const closing = parts.at(-1)
  if (parts.length > 1 && closing !== undefined && closing.length < minLength) {
    parts.pop()
    parts[parts.length - 1] = `${parts.at(-1)}\n\n${closing}`
  }
  return parts
}

function wavParts(wav: Uint8Array) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  const tag = (offset: number) => String.fromCharCode(...wav.subarray(offset, offset + 4))
  if (wav.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Not a WAV file')
  let fmt: Uint8Array | undefined
  let data: Uint8Array | undefined
  for (let offset = 12; offset + 8 <= wav.length; ) {
    const length = view.getUint32(offset + 4, true)
    const body = wav.subarray(offset + 8, Math.min(wav.length, offset + 8 + length))
    if (tag(offset) === 'fmt ') fmt = body
    else if (tag(offset) === 'data') data = body
    offset += 8 + length + (length % 2)
  }
  if (!fmt || fmt.length < 16 || !data) throw new Error('WAV file has no format or audio data')
  return { fmt, data }
}

/** Length in seconds of a PCM WAV file, from its byte rate and audio data size. */
export function wavDuration(wav: Uint8Array): number {
  const { fmt, data } = wavParts(wav)
  const byteRate = new DataView(fmt.buffer, fmt.byteOffset, fmt.byteLength).getUint32(8, true)
  return byteRate ? data.length / byteRate : 0
}

/** Joins PCM WAV files of the same format into one, in order. */
export function concatWav(wavs: Uint8Array[]): Uint8Array {
  const parts = wavs.map(wavParts)
  const fmt = parts[0]?.fmt
  if (!fmt) throw new Error('No WAV files to join')
  if (parts.some((part) => part.fmt.join() !== fmt.join()))
    throw new Error('WAV files use different formats')
  const dataLength = parts.reduce((sum, part) => sum + part.data.length, 0)
  const fmtSize = 8 + fmt.length + (fmt.length % 2)
  const out = new Uint8Array(12 + fmtSize + 8 + dataLength + (dataLength % 2))
  const view = new DataView(out.buffer)
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i++) out[offset + i] = tag.charCodeAt(i)
  }
  writeTag(0, 'RIFF')
  view.setUint32(4, out.length - 8, true)
  writeTag(8, 'WAVE')
  writeTag(12, 'fmt ')
  view.setUint32(16, fmt.length, true)
  out.set(fmt, 20)
  let offset = 12 + fmtSize
  writeTag(offset, 'data')
  view.setUint32(offset + 4, dataLength, true)
  offset += 8
  for (const part of parts) {
    out.set(part.data, offset)
    offset += part.data.length
  }
  return out
}
