import { TUNE } from '../shared/tuning.js'
import { actionAudio } from './action-audio.js'
import { cueBank } from './cue-bank.js'
import { edgeMaterial } from './edge-material.js'
import { contactAudio } from './impact-audio.js'
import { advanceBuild, finishBuild } from './build-steps.js'
import { soundstageSteps } from './soundstage.js'

// Leave ordinary levels alone. Soften stacked hits above 0.4 and reserve
// headroom for the separate music element, which peaks at about 0.30.
function effectsCurve() {
  return Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1
    const excess = Math.abs(x) - 0.4
    return excess <= 0 ? x : Math.sign(x) * (0.4 + 0.2 * Math.tanh(excess / 0.2))
  })
}

// The catch, checkpoint and shield sweeps separate the actions on small
// speakers. Keep the rest of the short cues behind their recorded layer.
const accents = {
  go: 0.92,
  countdown: 0.92,
  finish: 0.48,
  pickup: 0.79,
  trait: 0.59,
  passive: 0.71,
  blocked: 0.69,
  parry: 0.76,
  confirm: 0.65,
  shield: 0.74,
  lap: 0.89,
  jump: 0.47,
  drift: 0.42,
  hop: 0.33
}

// All effects use the Web Audio clock. Only unlock() needs a user gesture.
export function createAudio(encounters) {
  let cues, ctx, reserved, master, noise, stage, contacts
  let level = 0.88,
    muted = false,
    calm = false

  // Opening the output device can block the first tap for several frames.
  // Reserve an empty clock in an idle slot. Only the gesture resumes it,
  // connects any sources or starts fetching recordings.
  if (globalThis.AudioContext && globalThis.requestIdleCallback) {
    requestIdleCallback(() => {
      if (ctx || document.hidden) return
      try {
        reserved = new AudioContext()
        if (reserved.state === 'running') reserved.suspend().catch(() => {})
      } catch {
        // Some devices permit construction only inside a gesture.
      }
    })
  }

  function volume() {
    if (ctx) master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.7 * level, ctx.currentTime, 0.02)
    if (muted || document.hidden || level === 0) stop()
  }

  function noiseBuffer() {
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    return noise
  }

  function source(type) {
    if (type === 'noise') {
      const buffer = ctx.createBufferSource()
      buffer.buffer = noiseBuffer()
      buffer.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      buffer.connect(band)
      return { input: buffer, output: band }
    }
    const osc = ctx.createOscillator()
    osc.type = type
    return { input: osc, output: osc }
  }

  function voice(type, pan) {
    const { input, output } = source(type)
    const gain = ctx.createGain()
    gain.gain.value = 0
    output.connect(gain)
    if (pan && ctx.createStereoPanner) {
      const node = ctx.createStereoPanner()
      node.pan.value = pan
      gain.connect(node).connect(master)
    } else gain.connect(master)
    return { input, output, level: gain.gain, pitch: output.frequency }
  }

  // Keep a single partially built graph. A late join can finish it before
  // the first race update without restarting voices or repeating requests.
  function* prepare() {
    const buffer = noiseBuffer()
    yield
    contacts ??= contactAudio(ctx, master, buffer)
    yield
    stage = yield* soundstageSteps(ctx, master, buffer, contacts.clips)
  }
  const building = prepare()
  function warmStage() {
    if (!stage && !advanceBuild(building)) schedule()
  }
  function schedule() {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(warmStage, { timeout: 100 })
    else setTimeout(warmStage, 16)
  }

  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      ctx = reserved ?? new Context()
      master = ctx.createGain()
      master.gain.value = 0
      const ceiling = ctx.createWaveShaper()
      ceiling.curve = effectsCurve()
      master.connect(ceiling).connect(ctx.destination)
      volume()
      document.addEventListener('visibilitychange', volume)

      cues = cueBank(ctx, master)
      // Menu audio is available immediately. Prepare the racing layers
      // after the gesture, or on the first race update for a late join.
      schedule()
    }
    if (reserved || ctx.state !== 'running') ctx.resume().catch(() => {})
    reserved = null
    return ctx
  }

  function tone(type, from, to, duration, level, after = 0, pan = 0, attack = 0.008) {
    const { input, pitch, level: gain } = voice(type, pan)
    const now = ctx.currentTime + after
    pitch.setValueAtTime(from, now)
    pitch.exponentialRampToValueAtTime(to, now + duration)
    gain.setValueAtTime(0, now)
    gain.linearRampToValueAtTime(level, now + attack)
    gain.exponentialRampToValueAtTime(0.0001, now + duration)
    input.start(now)
    input.stop(now + duration)
    return input
  }

  // Cut only the scenery tails on a camera change or seek. Do not silence
  // the engine, countdown or a pickup that shares the same audio clock.
  const tails = new Set()
  const action = actionAudio(
    (...args) => {
      const source = tone(...args)
      tails.add(source)
      source.onended = () => tails.delete(source)
    },
    () => {
      for (const source of tails) source.stop()
      tails.clear()
    },
    encounters
  )

  function play(event, detail) {
    if (muted || !ctx || document.hidden) return
    // A fast click can arrive before resume() resolves. Schedule its short
    // feedback on the suspended clock so the first sample plays at resume.
    if (ctx.state !== 'running' && !(event === 'click' && ctx.state === 'suspended')) return
    const sound = cues.trigger(event, detail)
    if (sound === 'skip') return
    if (event !== 'drift' || detail?.burst !== 0) stage?.duck(event)
    const mix = sound === 'layered' ? (accents[event] ?? 0.28) : 1
    const sweep = (type, from, to, duration, gain, delay = 0) =>
      tone(type, from, to, duration, gain * mix, delay)
    switch (event) {
      case 'boost':
        sweep('noise', 380, 3300, 0.63, 0.68)
        break
      case 'click':
        sweep('triangle', 820, 460, 0.06, 0.16)
        break
      case 'gateAlert':
      case 'gateWind': {
        const warn = event === 'gateAlert'
        sweep('noise', 340, 3350, 0.74, 0.19)
        sweep('sine', 162, 621, 0.79, 0.12)
        sweep('triangle', 157, 635, 0.79, 0.075)
        if (warn) for (let i = 0; i < 3; i++) sweep('triangle', 1590, 860, 0.12, 0.235, i * 0.157)
        break
      }
      case 'gateMiss':
        sweep('noise', 2610, 240, 0.175, 0.23)
        sweep('sine', 380, 110, 0.26, 0.135)
        break
      case 'gateCross':
        sweep('noise', 4800, 320, 0.4, 0.49)
        sweep('sine', 238, 49, 0.46, 0.4)
        sweep('triangle', 1240, 93, 0.19, 0.2)
        sweep('sine', 540, 1860, 0.33, 0.07, 0.115)
        break
      case 'warning':
        sweep('triangle', 1440, 1020, 0.088, 0.26)
        sweep('triangle', 1440, 1020, 0.088, 0.22, 0.11)
        break
      case 'countdown':
        sweep('triangle', 520, 510, 0.24, 0.33)
        break
      case 'go':
        sweep('triangle', 1050, 1100, 0.55, 0.35)
        break
      case 'pad':
        sweep('sine', 310, 1120, 0.3, 0.23)
        break
      case 'jump':
        sweep('noise', 420, 2350, 0.47, 0.38)
        break
      case 'drift': {
        const kick = Math.min(1, (detail?.burst ?? 0.85) / TUNE.driftMax)
        sweep('triangle', 245 + kick * 80, 625 + kick * 470, 0.13 + kick * 0.16, 0.085 + kick * 0.12)
        break
      }
      case 'confirm':
        sweep('noise', 3000, 1500, 0.14, 0.38)
        sweep('sine', 1040, 650, 0.12, 0.23)
        break
      case 'blocked':
        sweep('triangle', 790, 180, 0.19, 0.23)
        sweep('noise', 2400, 540, 0.21, 0.28)
        break
      case 'parry':
        sweep('noise', 3800, 620, 0.17, 0.29)
        sweep('triangle', 370, 1750, 0.37, 0.29, 0.036)
        break
      case 'passive':
        sweep('triangle', 440, 1280, 0.19, 0.17)
        sweep('noise', 810, 2800, 0.22, 0.28)
        break
      case 'pickup':
        sweep('sine', 620, 2350, 0.24, 0.32)
        break
      case 'shield':
        sweep('triangle', 220, 1250, 0.6, 0.29)
        break
      case 'hop':
        sweep('noise', 340, 1800, 0.55, 0.45)
        sweep('sine', 90, 290, 0.32, 0.33)
        break
      case 'pulse':
        sweep('noise', 1200, 80, 0.6, 0.56)
        sweep('sine', 180, 42, 0.7, 0.65)
        sweep('triangle', 530, 64, 0.46, 0.16, 0.04)
        break
      case 'phase':
        sweep('noise', 650, 3800, 0.59, 0.29)
        sweep('sine', 1650, 130, 0.65, 0.22)
        sweep('sine', 1610, 118, 0.65, 0.2, 0.018)
        break
      case 'mine':
        sweep('noise', 700, 280, 0.15, 0.55)
        sweep('sine', 118, 68, 0.21, 0.44)
        sweep('triangle', 936, 840, 0.12, 0.2, 0.13)
        break
      case 'siphon':
        sweep('sine', 2000, 114, 0.35, 0.32)
        sweep('noise', 3200, 310, 0.37, 0.35)
        break
      case 'slick':
        sweep('noise', 5700, 240, 0.44, 0.44)
        sweep('noise', 1710, 310, 0.36, 0.36, 0.12)
        break
      case 'volley':
        for (let i = 0; i < 3; i++) {
          sweep('noise', 5200 - i * 500, 300, 0.18, 0.32, 0.064 * i)
          sweep('triangle', 385 - i * 32, 80, 0.18, 0.25, 0.064 * i)
        }
        break
      case 'wave':
        sweep('sine', 710, 185, 0.23, 0.26)
        sweep('noise', 2200, 185, 0.36, 0.42)
        sweep('sine', 720, 77, 0.23, 0.27, 0.09)
        break
      case 'cell':
        sweep('sine', 740, 2250, 0.22, 0.28)
        sweep('sine', 810, 2400, 0.39, 0.22, 0.12)
        break
      case 'turbo':
        sweep('triangle', 179, 865, 0.55, 0.26)
        sweep('noise', 300, 3200, 0.71, 0.49)
        break
      case 'trait':
        sweep('triangle', 421, 920, 0.18, 0.16)
        sweep('sine', 642, 1560, 0.26, 0.17, 0.065)
        break
      case 'bolt':
      case 'throw':
        sweep('noise', 4800, 550, 0.35, 0.45)
        sweep('triangle', 440, 55, 0.29, 0.33)
        break
      case 'impact':
        sweep('noise', 1800, 125, 0.44, 0.72)
        sweep('sine', 150, 38, 0.44, 0.56)
        break
      case 'splitTime':
        sweep('triangle', 1350, 940, 0.13, 0.31)
        break
      case 'lap':
        // Two quick timing marks cut through the wind on the final lap.
        sweep('triangle', 1830, 830, 0.112, 0.33)
        sweep('sine', 1055, 1770, 0.37, 0.37, 0.162)
        break
      case 'finish':
        sweep('triangle', 335, 1500, 0.92, 0.36)
        sweep('noise', 680, 3600, 1.35, 0.25)
        break
    }
  }

  function impact(event, track, pan, gain) {
    if (muted || !ctx || ctx.state !== 'running' || document.hidden) return
    contacts ??= contactAudio(ctx, master, noiseBuffer())
    // A snapshot may have carried the car beyond the original point of contact.
    const edge = event.source === 'rail' && track ? edgeMaterial(track, event, event.side) : undefined
    contacts.impact(event, pan, gain, edge)
  }

  function update(me, race, now) {
    if (!ctx || ctx.state !== 'running' || muted || document.hidden || level === 0) return
    if (!stage) finishBuild(building)
    const ages = action(me, race, calm)
    // Grinding drag persists between impulses when the car stays pressed against an edge.
    const scrape = me.scrape || (!me.air && me.grind ? 0.4 * me.grind : 0)
    const edge = scrape ? edgeMaterial(race?.track ?? me.track, me, Math.sign(scrape)) : undefined
    contacts.update(me.v, scrape, edge)
    if (stage.update(me, race, now, calm, ages)) play('boost')
  }

  function stop() {
    action(null)
    contacts?.stop()
    stage?.stop()
  }

  return {
    unlock,
    play,
    impact,
    update,
    stop,
    mute(value, effectsLevel = 0.88, reducedMotion = false) {
      if (reducedMotion) action(null)
      calm = reducedMotion
      level = effectsLevel
      muted = value
      volume()
    }
  }
}
