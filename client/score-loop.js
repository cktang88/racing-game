// Times are in seconds from the first audible frame of each 48 kHz master.
// A matching kick inside each recording straddles the full-length repeat.
// The cold-start cue ends on a bar line, with a few more complete MP3
// frames for the splice. Byte and packet counts come from ffprobe.
export const masters = {
  'Lido-Days': { duration: 48, kick: 16, cue: 4, bytes: 105068, packets: 174 },
  Sunbreak: { duration: 76.8, kick: 3.2, cue: 6.4, bytes: 180812, packets: 274 },
  Cinder: { duration: 89.6, kick: 6.4, cue: 6.4, bytes: 173612, packets: 274 },
  Nightshift: { duration: 89.3, kick: 22.32558, cue: 16.741395, bytes: 387980, packets: 705, pickup: 11.16 },
  Spumante: { duration: 115.2, kick: 3.2, cue: 6.4, bytes: 108140, packets: 274 },
  Heatline: { duration: 102.4, kick: 6.4, cue: 6.4, bytes: 164588, packets: 274 },
  Afterimage: { duration: 111.6, kick: 5.581395, cue: 5.581395, bytes: 155756, packets: 240 }
}

// Hand decodeAudioData a whole, independently decodable MP3. Only the
// Xing counts in this private copy change. Keep the cached master intact.
export async function cueBytes(name, parts) {
  const { bytes, packets } = masters[name]
  const data = await new Blob(parts).slice(0, bytes).arrayBuffer()
  const view = new DataView(data)
  if (view.getUint32(80) !== 0x58696e67 || view.getUint32(84) !== 15) return
  view.setUint32(88, packets)
  view.setUint32(92, bytes - 44)
  return data
}

// Edit only the newly decoded copy, once. Keep the full tempo and both
// channels in phase. The masters start with ~25 ms of quiet, but the fill
// carries right up to the final sample. Splice across contiguous samples of
// the matching attack instead of shortening the beat on every repeat.
export function scoreLoop(name, buffer, intro = false) {
  const rate = buffer.sampleRate
  const { duration, kick, cue, pickup = 0, packets } = masters[name]
  const seconds = intro ? packets * 0.024 : duration
  const frames = Math.round(seconds * rate)
  const excess = buffer.length - frames
  if (intro && (excess < -0.05 * rate || excess > 2)) return
  if (!intro && (excess < -2 || excess > 0.07 * rate))
    return { buffer, delay: 0, start: 0, end: buffer.duration }
  // Compensate for decoders exposing the 1105-sample MPEG lead-in.
  const leadIn = Math.round(rate * (1105 / 48000))
  const delay = excess >= (intro ? -2 : leadIn) ? leadIn : 0
  // Only the intro repeats a small section, and only on slow connections.
  // Join it just after the attack so its beginning matches the full song.
  const first = delay + (intro ? Math.round((pickup + 0.08) * rate) : 0)
  const last = intro ? delay + Math.round((cue + 0.08) * rate) : Math.min(buffer.length, delay + frames)
  const splice = intro ? first : delay + Math.round(kick * rate)
  const lead = Math.round(0.045 * rate)
  const hold = Math.round(0.028 * rate)
  const tail = intro ? 0 : Math.round(0.059 * rate)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const samples = buffer.getChannelData(ch)
    for (let i = -lead; i < tail; i++) {
      const j = (i < 0 ? last : first) + i
      const slope = i < 0 ? -i / lead : Math.max(0, (i - hold) / (tail - hold))
      const weight = 0.5 + 0.5 * Math.cos(Math.PI * slope)
      samples[j] += (samples[splice + i] - samples[j]) * weight
    }
  }
  return { buffer, intro, delay: delay / rate, start: (first - delay) / rate, end: (last - delay) / rate }
}
