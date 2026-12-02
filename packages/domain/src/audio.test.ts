import { describe, expect, it } from 'vitest'
import { concatWav, speechParagraphs, spokenDate, wavDuration } from './audio.ts'

// 8 kHz, mono, 16-bit PCM: 16,000 bytes per second.
function wav(samples: number[], sampleRate = 8000) {
  const out = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(out.buffer)
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < 4; i++) out[offset + i] = value.charCodeAt(i)
  }
  tag(0, 'RIFF')
  view.setUint32(4, out.length - 8, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (const [i, sample] of samples.entries()) view.setInt16(44 + i * 2, sample, true)
  return out
}

describe('WAV helpers', () => {
  it('measures and joins PCM WAV files in order', () => {
    const joined = concatWav([wav([1, 2]), wav([3, 4, 5])])
    expect(joined).toEqual(wav([1, 2, 3, 4, 5]))
    expect(wavDuration(wav(new Array(4000).fill(0)))).toBe(0.5)
  })

  it('refuses to join different formats', () => {
    expect(() => concatWav([wav([1]), wav([1], 16000)])).toThrow('different formats')
  })
})

describe('speechParagraphs', () => {
  const long = (word: string) => `${word} `.repeat(80).trim()

  it('joins short opening lines and a short closing to their neighbours', () => {
    const script = `Hey Nico, it's November 30.\n\nHere's your news.\n\n${long('one')}\n\n${long('two')}\n\nThat's all for today.`
    expect(speechParagraphs(script)).toEqual([
      `Hey Nico, it's November 30.\n\nHere's your news.\n\n${long('one')}`,
      `${long('two')}\n\nThat's all for today.`,
    ])
  })

  it('keeps a short script whole', () => {
    expect(speechParagraphs('Hello.\n\n\nBye.')).toEqual(['Hello.\n\nBye.'])
  })
})

describe('spokenDate', () => {
  it('writes the day as an ordinal word in the listener’s time zone', () => {
    const date = new Date('2026-12-02T03:00:00Z')
    expect(spokenDate(date, 'UTC')).toBe('December second')
    expect(spokenDate(date, 'America/Los_Angeles')).toBe('December first')
    expect(spokenDate(new Date('2026-10-27T12:00:00Z'), 'UTC')).toBe('October twenty-seventh')
  })

  it('rejects an unknown time zone', () => {
    expect(() => spokenDate(new Date(), 'Not/AZone')).toThrow(RangeError)
  })
})
