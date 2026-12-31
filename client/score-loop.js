// Times are in seconds from the first audible frame of each 48 kHz master.
// A matching kick inside each recording straddles the full-length repeat.
// The cold-start cue ends on a bar line, with a few more complete MP3
// frames for the splice. Byte and packet counts come from ffprobe.
// Licensed songs end with a tail that carries on past the repeat, so they
// blend that over their own first beat and need no matching kick.
// A band playing live drifts, so its downbeats are listed one by one.
export const masters = {
  'Lido-Days': { duration: 48, kick: 16, cue: 4, bytes: 105068, packets: 174 },
  Sunbreak: { duration: 76.8, kick: 3.2, cue: 6.4, bytes: 180812, packets: 274, bar: 1.6 },
  Cinder: { duration: 89.6, kick: 6.4, cue: 6.4, bytes: 173612, packets: 274, bar: 1.6 },
  Nightshift: {
    duration: 89.3,
    kick: 22.32558,
    cue: 16.741395,
    bytes: 387980,
    packets: 705,
    pickup: 11.16,
    bar: 240 / 172
  },
  Spumante: { duration: 115.2, kick: 3.2, cue: 6.4, bytes: 108140, packets: 274, bar: 1.6 },
  Heatline: { duration: 102.4, kick: 6.4, cue: 6.4, bytes: 164588, packets: 274, bar: 1.6 },
  Afterimage: { duration: 111.6, kick: 5.581395, cue: 5.581395, bytes: 155756, packets: 240, bar: 240 / 172 },
  '900-Turbo': {
    duration: 81.225604,
    tail: 0.06,
    cue: 5.12,
    bytes: 131372,
    packets: 221,
    bars: [
      0, 1.3, 2.543, 3.831, 5.12, 6.42, 7.732, 9.009, 10.304, 11.616, 12.922, 14.205, 15.511, 16.8, 18.013,
      19.307, 20.584, 21.885, 23.127, 24.393, 25.693, 26.97, 28.323, 29.611, 30.906, 32.177, 33.437, 34.702,
      35.997, 37.239, 38.528, 39.782, 41.07, 42.33, 43.624, 44.931, 46.144, 47.386, 48.594, 49.842, 51.037,
      52.262, 53.464, 54.712, 55.948, 57.214, 58.468, 59.733, 60.976, 62.229, 63.483, 64.749, 66.055, 67.326,
      68.598, 69.857, 71.129, 72.371, 73.596, 74.861, 76.132, 77.38, 78.652, 79.923
    ]
  },
  Aguaviva: {
    duration: 90.370292,
    tail: 0.06,
    cue: 5.671,
    bytes: 141164,
    packets: 244,
    bars: [
      0, 1.451, 2.821, 4.249, 5.671, 7.076, 8.487, 9.927, 11.326, 12.765, 14.216, 15.656, 17.084, 18.524,
      19.934, 21.362, 22.779, 24.189, 25.623, 27.04, 28.485, 29.901, 31.324, 32.752, 34.18, 35.602, 37.047,
      38.446, 39.811, 41.186, 42.574, 43.961, 45.36, 46.765, 48.141, 49.563, 50.985, 52.413, 53.812, 55.223,
      56.628, 58.091, 59.46, 60.86, 62.253, 63.663, 65.051, 66.502, 67.889, 69.277, 70.687, 72.098, 73.497,
      74.908, 76.312, 77.723, 79.134, 80.527, 81.937, 83.336, 84.759, 86.163, 87.568, 88.973
    ]
  },
  'Fiddles-McGinty': {
    duration: 77.241375,
    tail: 0.06,
    cue: 5.517241,
    bytes: 135884,
    packets: 238,
    bar: 1.37931
  },
  'Enchanted-Festival': {
    duration: 93.203875,
    tail: 0.06,
    cue: 4.660194,
    bytes: 125612,
    packets: 202,
    bar: 2.330097
  },
  'Blackmoor-Colossus': {
    duration: 65.882354,
    tail: 0.06,
    cue: 5.647059,
    bytes: 141068,
    packets: 243,
    bar: 1.882353
  },
  'Future-Gladiator': {
    duration: 90.909083,
    tail: 0.06,
    cue: 5.454545,
    bytes: 144236,
    packets: 235,
    bar: 1.818182
  }
}

// Seconds from a point in the loop to the first downbeat at least `lead` away.
export function untilBar(name, at, lead) {
  const { bar, bars, duration } = masters[name]
  if (!bars) return Math.ceil((at + lead) / bar) * bar - at
  return (bars.find(time => time >= at + lead) ?? duration + (at + lead > duration ? bars[1] : 0)) - at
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
  const { duration, kick = duration, cue, pickup = 0, packets, tail: spare = 0 } = masters[name]
  const seconds = intro ? packets * 0.024 : duration
  const frames = Math.round(seconds * rate)
  const excess = buffer.length - frames - (intro ? 0 : Math.round(spare * rate))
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
