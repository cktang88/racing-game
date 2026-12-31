import { asset } from './assets.js'
import { cueBytes, masters, scoreLoop, untilBar } from './score-loop.js'

const levels = {
  'Lido-Days': 0.33,
  Sunbreak: 0.23,
  Cinder: 0.267,
  Nightshift: 0.273,
  Spumante: 0.295,
  Heatline: 0.255,
  Afterimage: 0.246,
  '900-Turbo': 0.285,
  Aguaviva: 0.285,
  'Fiddles-McGinty': 0.285,
  'Enchanted-Festival': 0.285,
  'Blackmoor-Colossus': 0.285,
  'Future-Gladiator': 0.285
}

// A second instrumental takes the middle stint. On the last lap bring
// back the circuit theme at its lead break. Each song keeps its own bars.
const sets = {
  Sunbreak: { middle: 'Spumante', returnAt: 25.6 },
  Cinder: { middle: 'Heatline', returnAt: 44.8 },
  Nightshift: { middle: 'Afterimage', returnAt: (36 * 240) / 172 },
  '900-Turbo': { middle: 'Aguaviva', returnAt: 53.464 },
  'Fiddles-McGinty': { middle: 'Enchanted-Festival', returnAt: 60.69 },
  'Blackmoor-Colossus': { middle: 'Future-Gladiator', returnAt: 0 }
}
const preroll = 0.085
const track = name => ({ name, offset: 0, run: 0 })
const url = song => asset('/' + song.name + '.mp3')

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
  // Keep the compressed masters. During a race only the selected pair
  // needs decoded PCM. Evict menu PCM while loading the middle stint.
  const files = new Map()
  let ctx, decoder, race, live, tail, media, middle
  let stint = 0,
    progress = 0
  let unlocked = false,
    playing = false,
    restart = false,
    volume = 0.85
  let decoding = Promise.resolve()

  const audible = () => unlocked && volume > 0 && !document.hidden
  const desired = () => (playing && race ? (stint === 1 ? middle : race) : menu)
  const current = song => song === race || song === middle || (song === menu && !middle)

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
            if (!audible() || !current(song)) return
            const buffer = await decoder.decodeAudioData(await blob.arrayBuffer())
            if (!current(song)) return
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

  function start(song, level, downbeat) {
    if (live?.song === song && live.run === song.run) {
      if (live.loop !== song.loop) handoff(ctx, live)
      if (live.to !== level) {
        const now = ctx.currentTime
        // Changing volume before a scheduled bar must preserve both fades.
        if (tail && now < live.began) {
          const remaining = live.end - live.start
          const g = tail.gain
          g.cancelScheduledValues(now)
          const oldLevel = levels[tail.song.name] * volume
          g.setValueAtTime(tail.from, now)
          g.linearRampToValueAtTime(oldLevel, Math.min(now + 0.042, live.began))
          g.setValueAtTime(oldLevel, live.began)
          g.linearRampToValueAtTime(0, live.end)
          tail.from = oldLevel
          fade(live, level, live.began, remaining)
        } else fade(live, level, now, 0.042)
      }
      return
    }
    const replay = live?.song.name === song.name
    const duration = downbeat ? preroll : live && !replay ? 0.24 : 0.033
    const output = ctx.createGain()
    output.gain.value = 0
    output.connect(ctx.destination)
    const next = { output, gain: output.gain, song, run: song.run, from: 0, to: 0 }
    // Attach large buffers before reading the clock. On busy devices the
    // browser can take several render quanta to acquire both channels.
    const source = connect(ctx, next)
    const when = Math.max(ctx.currentTime + 0.025, (downbeat || 0) - duration)
    end(duration, when)
    live = next
    const at = replay ? when + duration : when
    fade(live, level, at, duration)
    play(live, source, at, downbeat ? (song.offset + song.loop.end - duration) % song.loop.end : song.offset)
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
    if (!Object.hasOwn(sets, name)) return
    restart = playing
    if (race?.name !== name) race = track(name)
    warm(race)
  }
  // No timers or rank checks. The next bar comes from the current source's
  // audio clock. A stalled download leaves that source playing seamlessly.
  function drive(fraction) {
    if (!playing || !race || !decoder || !audible() || media || !live) return
    if (stint === 2) {
      // Rebuild menu PCM only after the previous track's tail has ended.
      if (!tail && !menu.loop && !menu.loading && !menu.stream && files.has(menu.name)) warm(menu)
      return
    }
    progress = Math.max(progress, fraction)
    if (progress < 0.18 || live.song !== desired() || live.loop.intro) return
    const set = sets[race.name]
    if (!middle) {
      if (progress >= 0.76) {
        stint = 2
        return
      }
      middle = track(set.middle)
      menu.loop = null
    }
    if (!stint) {
      if (progress >= 0.78) {
        stint = 2
        middle = null
        return
      }
      if (!middle.loading && !middle.loop && !middle.stream) warm(middle)
      if (!middle.loop || middle.loop.intro) return
    }
    const now = ctx.currentTime
    // The incoming middle song starts just before the end of its loop.
    // Wait for the downbeat before checking whether that loop is over.
    if (now <= live.began + (stint ? preroll : 0)) return
    const at = position(live, now)
    const minimum = stint ? 0.8 : 0.38
    const remaining = live.loop.end - at
    if (progress < minimum && remaining > 3.6) return
    // Choose the last complete bar if we're near the join. Otherwise
    // schedule the transition one musical bar ahead at most.
    const wait = untilBar(live.song.name, at, 0.14)
    const next = stint ? race : middle
    next.offset = stint ? set.returnAt : 0
    stint++
    start(next, levels[next.name] * volume, now + wait)
    if (stint === 2) middle = null
  }
  function sync(inRace, muted, musicVolume) {
    volume = muted ? 0 : musicVolume
    const reset = inRace && race && (!playing || restart)
    if (!inRace || reset) {
      stint = progress = 0
      middle = null
    }
    if (reset) {
      race.offset = masters[race.name].pickup ?? 0
      race.run++
    }
    restart = false
    playing = inRace
    refresh()
    if (race && !playing) warm(race)
  }
  return { unlock, prepare, sync, drive }
}
