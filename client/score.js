import { cueBytes, masters, scoreLoop } from './score-loop.js'

const levels = { 'Lido-Days': 0.33, Sunbreak: 0.23, Cinder: 0.267, Nightshift: 0.273 }
const track = name => ({ name, offset: 0, run: 0 })
const url = song => '/' + song.name + '.mp3'

// Anchor the envelope on the audio clock. An interrupted fade starts at
// its current level, even when the display thread has missed frames.
function fade(voice, level, now, duration) {
  const { gain, start, end, from, to } = voice
  const progress = end > start ? Math.max(0, Math.min(1, (now - start) / (end - start))) : 1
  const value = from + progress * (to - from)
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(value, now)
  gain.linearRampToValueAtTime(level, now + duration)
  voice.start = now
  voice.end = now + duration
  voice.from = value
  voice.to = level
}

function position(voice, at) {
  const {
    loop: { start, end },
    offset,
    began
  } = voice
  const time = offset + Math.max(0, at - began)
  return time < end ? time : start + ((time - start) % (end - start))
}

function connect(ctx, voice) {
  const loop = voice.song.loop
  const source = ctx.createBufferSource()
  source.buffer = loop.buffer
  source.loop = true
  source.loopStart = loop.delay + loop.start
  source.loopEnd = loop.delay + loop.end
  source.connect(voice.output)
  return source
}

function play(voice, source, at, offset) {
  const loop = voice.song.loop
  source.start(at, loop.delay + offset)
  Object.assign(voice, { loop, source, began: at, offset })
}

// Swap once, at exactly the same sample in both decodes. Leave enough
// scheduling lead for the audio thread and stay clear of both splices.
function handoff(ctx, voice) {
  const source = connect(ctx, voice)
  let at = ctx.currentTime + 0.03
  const offset = position(voice, at)
  if (offset < 0.09 || voice.loop.end - offset < 0.05) at += 0.18
  const cue = voice.source
  cue.stop(at)
  cue.onended = () => cue.disconnect()
  play(voice, source, at, position(voice, at))
}

export function createScore() {
  const menu = track('Lido-Days')
  // Only four assets can enter the compressed cache. Keep full PCM for
  // the menu and the selected circuit. New race grids share the same PCM.
  const files = new Map()
  let ctx, decoder, race, live, tail, media
  let unlocked = false,
    playing = false,
    restart = false,
    volume = 0.85
  let decoding = Promise.resolve()

  const audible = () => unlocked && volume > 0 && !document.hidden
  const desired = () => (playing && race ? race : menu)

  async function intro(song, parts) {
    try {
      const data = await cueBytes(song.name, parts)
      if (!data || !audible() || desired() !== song) return
      const buffer = await decoder.decodeAudioData(data)
      if (song.loop || song.stream || desired() !== song) return
      song.loop = scoreLoop(song.name, buffer, true)
      refresh()
    } catch {
      // The full file is still loading on browsers rejecting a short cue.
    }
  }

  async function load(song) {
    const response = await fetch(url(song))
    if (!response.ok) throw new Error('Missing soundtrack')
    if (!response.body?.getReader) return response.blob()
    const reader = response.body.getReader()
    const parts = []
    let bytes = 0,
      offered = false
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return new Blob(parts, { type: 'audio/mpeg' })
      parts.push(value)
      bytes += value.length
      if (!offered && bytes >= masters[song.name].bytes && desired().name === song.name && audible()) {
        offered = true
        intro(desired(), parts)
      }
    }
  }

  function warm(song) {
    if (!decoder || !audible() || song.loading || (song.loop && !song.loop.intro) || song.stream) return
    song.loading = true
    // Transfer independently. Serialize full decodes and skip superseded
    // choices so quickly cycling the lobby doesn't inflate peak PCM usage.
    if (!files.has(song.name)) files.set(song.name, load(song))
    files.get(song.name).then(
      blob => {
        decoding = decoding.then(async () => {
          try {
            if (!audible() || (song !== menu && song !== race)) return
            const buffer = await decoder.decodeAudioData(await blob.arrayBuffer())
            if (song !== menu && song !== race) return
            song.loop = scoreLoop(song.name, buffer)
          } catch {
            song.stream = blob
          } finally {
            song.loading = false
          }
          if (desired() === song) refresh()
        })
      },
      () => {
        files.delete(song.name)
        song.loading = false
        song.stream = true
        if (desired() === song) refresh()
      }
    )
  }

  function cutTail() {
    if (!tail) return
    tail.source.onended = null
    tail.source.stop()
    tail.source.disconnect()
    tail.output.disconnect()
    tail = null
  }

  function end(duration, now = ctx?.currentTime) {
    cutTail()
    if (!live) return
    const { song, source, run } = live
    if (song.run === run) song.offset = position(live, now + duration)
    tail = live
    live = null
    if (!duration) return cutTail()
    fade(tail, 0, now, duration)
    source.onended = () => {
      if (tail?.source !== source) return
      source.disconnect()
      tail.output.disconnect()
      tail = null
    }
    source.stop(now + duration)
  }

  function start(song, level) {
    if (live?.song === song && live.run === song.run) {
      if (live.loop !== song.loop) handoff(ctx, live)
      if (live.to !== level) fade(live, level, ctx.currentTime, 0.042)
      return
    }
    const replay = live?.song.name === song.name
    const duration = live && !replay ? 0.24 : 0.033
    const output = ctx.createGain()
    output.gain.value = 0
    output.connect(ctx.destination)
    const next = { output, gain: output.gain, song, run: song.run, from: 0, to: 0 }
    // Attach large buffers before reading the clock. On busy devices the
    // browser can take several render quanta to acquire both channels.
    const source = connect(ctx, next)
    const when = ctx.currentTime + 0.025
    end(duration, when)
    live = next
    const at = replay ? when + duration : when
    fade(live, level, at, duration)
    play(live, source, at, song.offset)
  }

  // Native fallback for browsers without a usable Web Audio decoder.
  // Reuse an already fetched MP3 via a blob URL when only decoding failed.
  function pauseMedia(release) {
    if (!media) return
    const { audio, song, objectURL, run } = media
    if (!audio.paused) {
      audio.pause()
      if (song.run === run) song.offset = audio.currentTime
    }
    if (!release) return
    if (objectURL) {
      audio.removeAttribute('src')
      audio.load()
      URL.revokeObjectURL(objectURL)
    }
    media = null
  }

  function stream(song, level) {
    end(0)
    if (media?.song !== song) {
      pauseMedia(true)
      const objectURL = song.stream instanceof Blob ? URL.createObjectURL(song.stream) : null
      // Hold only the menu and selected native stream on older browsers.
      const audio = song.audio ?? new Audio()
      if (!song.audio) {
        audio.loop = true
        audio.src = objectURL || url(song)
        if (!objectURL) song.audio = audio
      }
      media = { audio, objectURL, song }
    }
    const { audio } = media
    audio.volume = level
    if (media.run !== song.run) {
      media.run = song.run
      audio.currentTime = song.offset
    }
    if (audio.paused) audio.play()?.catch(() => {})
  }

  function refresh() {
    if (!audible()) {
      end(document.hidden ? 0 : 0.012)
      pauseMedia(false)
      return
    }
    const song = desired()
    const level = levels[song.name] * volume
    if (!decoder || song.stream) return stream(song, level)
    warm(song)
    if (!song.loop) {
      if (live) fade(live, levels[live.song.name] * volume, ctx.currentTime, 0.042)
      if (media) media.audio.volume = levels[media.song.name] * volume
      return
    }
    pauseMedia(true)
    start(song, level)
  }

  // main applies saved mute and volume via sync on the first gesture.
  function unlock(context) {
    if (!unlocked) {
      unlocked = true
      ctx = context
      decoder = ctx?.decodeAudioData ? ctx : null
      if (decoder?.sampleRate > 48000 && typeof OfflineAudioContext === 'function') {
        // No need to keep upsampled copies of 48 kHz recordings.
        try {
          decoder = new OfflineAudioContext(2, 1, 48000)
        } catch {
          // The unlocked live context also works if offline audio is unavailable.
        }
      }
    } else if (media?.audio.paused) refresh()
  }
  function prepare(name) {
    if (!Object.hasOwn(levels, name) || name === menu.name) return
    restart = playing
    if (race?.name !== name) race = track(name)
    warm(race)
  }
  function sync(inRace, muted, musicVolume) {
    volume = muted ? 0 : musicVolume
    if (inRace && race && (!playing || restart)) {
      // The port's saxophone enters during lap two. The full recording
      // remains in the loop on longer runs.
      race.offset = masters[race.name].pickup ?? 0
      race.run++
    }
    restart = false
    playing = inRace
    refresh()
    if (race && !playing) warm(race)
  }
  return { unlock, prepare, sync }
}
