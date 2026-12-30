import assert from 'node:assert/strict'
import test from 'node:test'
import { createAudio } from '../client/audio.js'
import { engineBank, engineVoice, gearbox, motorType } from '../client/drive-audio.js'
import { localMotion, fieldVoice } from '../client/field-audio.js'
import { createSoundstage, buildLayers } from '../client/soundstage.js'
import { jointVoice, roadProfile, tyreProfiles } from '../client/deck-audio.js'
import { WHEELBASE } from '../shared/vehicle.js'
import { roadVoice } from '../client/road-audio.js'
import { splitStreets } from '../client/districts.js'
import { roadSections } from '../client/ribbons.js'
import { MODELS } from '../shared/models.js'
import { TRACKS } from '../shared/track.js'
import { LAPS } from '../shared/tuning.js'

const car = (id = 0) => ({
  id,
  track: 'lido',
  model: 'pack',
  chassis: 'street',
  route: 0,
  v: 0,
  vx: 0,
  s: 0,
  x: 0
})
const bank = engineBank({
  createPeriodicWave(real, imag) {
    return { real, imag }
  }
})

test('engine follows the drive model, independent of the trait, with a gearless hover override', () => {
  const me = car()
  me.power = 'flow'
  assert.equal(motorType(me), 'pack')
  for (const model of MODELS) assert.equal(motorType({ ...me, model }), model)
  me.model = 'pursuit'
  me.chassis = 'hover'
  assert.equal(motorType(me), 'hover')
  const state = { gear: 0, lastShift: -1 }
  const values = Array.from({ length: 76 }, (_, v) => gearbox({ v }, bank.hover, state, v / 60, !v))
  assert.ok(values.every((v, i) => Number.isFinite(v) && (!i || v > values[i - 1])))
  assert.equal(state.gear, 0)
  assert.equal(new Set(Object.values(bank).map(item => JSON.stringify(item.wave))).size, MODELS.length + 1)
})

test('Nivale direct drive reaches maximum revs without combustion shifts', () => {
  const state = { gear: 0, lastShift: -1 }
  let last = -1
  for (let v = 0; v <= 78; v++) {
    const rev = gearbox({ v }, bank.volt, state, v / 60, !v)
    assert.ok(rev > last)
    last = rev
  }
  assert.equal(last, 1)
  assert.equal(state.lastShift, -1)
})

test('gears hold near a threshold and recover the correct ratio on a fresh high-speed snapshot', () => {
  for (const spec of [bank.pack, bank.pursuit, bank.flow, bank.estate]) {
    const state = { gear: 0, lastShift: -1 }
    const sample = (v, t, fresh = false) => gearbox({ v }, spec, state, t, fresh)
    const threshold = spec.shift[0]
    const before = sample(threshold, 0, true)
    assert.ok(sample(threshold + 0.2, 0.02) < before)
    assert.equal(state.gear, 1)
    sample(threshold - 1, 0.4)
    assert.equal(state.gear, 1)
    sample(threshold - 5, 0.55)
    assert.equal(state.gear, 0)
    sample(78, 0.57, true)
    assert.equal(state.gear, spec.shift.length - 1)
    assert.equal(sample(0, 0.6, true), 0)
  }
})

test('stereo projection respects track heading, lap seams, airborne height and route divergence', () => {
  const me = { ...car(), v: 45 }
  for (const track of Object.values(TRACKS)) {
    me.s = track.length - 3
    const listener = track.sample(me.s)
    const source = { ...me, s: 3, x: 3.2, v: 59 }
    const passing = localMotion(track, listener, me, source)
    assert.ok(passing.lateral > 2 && passing.along > 4 && passing.radial > 6)
    const closing = localMotion(track, listener, me, { ...source, s: me.s - 6, x: -3.2, lift: 3 })
    assert.ok(closing.lateral < -2 && closing.along < -4 && closing.radial < -6 && closing.height > 1)
    for (const cut of track.cuts) {
      me.s = (cut.start + cut.end) / 2
      const p = localMotion(track, track.sample(me.s), me, { ...source, x: 0, s: me.s, route: cut.route })
      assert.equal(Math.sign(p.lateral), cut.side)
      assert.ok(p.distance > 10)
      assert.ok(Math.abs(p.height - cut.rise) < 0.001)
    }
  }
})

// Model Web Audio scheduling without requesting an output device.
function graph(stereo = true) {
  const param = () => ({
    value: 0,
    setTargetAtTime(value, t, tau) {
      assert.ok(tau > 0)
      this.setValueAtTime(value, t)
    },
    setValueAtTime(value, t) {
      assert.ok(Number.isFinite(t) && Number.isFinite(value))
      this.value = value
    },
    linearRampToValueAtTime(value, t) {
      this.setValueAtTime(value, t)
    },
    exponentialRampToValueAtTime(value, t) {
      this.setValueAtTime(value, t)
    },
    cancelScheduledValues() {}
  })
  const sources = [],
    oscillators = []
  function node() {
    return {
      gain: param(),
      frequency: param(),
      pan: param(),
      playbackRate: param(),
      detune: param(),
      Q: param(),
      delayTime: param(),
      connect(target) {
        return target
      },
      disconnect() {},
      setPeriodicWave(wave) {
        this.wave = wave
      },
      start() {
        this.running = true
      },
      stop() {
        this.running = false
      }
    }
  }
  const ctx = {
    sampleRate: 24000,
    currentTime: 0,
    createPeriodicWave(real, imag) {
      return { real, imag }
    },
    createBuffer(channels, n) {
      const data = Array.from({ length: channels }, () => new Float32Array(n))
      return {
        getChannelData(i) {
          return data[i]
        }
      }
    },
    createBufferSource() {
      const s = node()
      sources.push(s)
      return s
    },
    createOscillator() {
      const s = node()
      oscillators.push(s)
      return s
    },
    createBiquadFilter: node,
    createGain: node,
    createDelay: node,
    createWaveShaper: node,
    createStereoPanner: stereo ? node : undefined
  }
  return { ctx, sources, oscillators, noise: ctx.createBuffer(1, ctx.sampleRate * 2) }
}

test('a full grid reuses three spatial voices, suppresses airborne boost and plays one landing per flight', t => {
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('Offline')))
  const { ctx, sources, oscillators, noise } = graph()
  const stage = createSoundstage(ctx, ctx.createGain(), noise)
  const race = {
    track: 'lido',
    cars: Array.from({ length: 8 }, (_, i) => ({ ...car(i), s: i * 5, x: i % 2 ? -3 : 3 }))
  }
  const me = race.cars[0]
  const stock = sources.length
  assert.equal(oscillators.length, 5)
  function tick(time) {
    ctx.currentTime = time
    return stage.update(me, race, time * 1000)
  }
  assert.equal(tick(0), false)
  me.air = 1
  me.boosting = true
  me.vy = 8
  assert.equal(tick(0.1), false)
  me.air = 0.18
  me.vy = -9
  tick(0.34)
  me.air = 0
  me.vy = 0
  assert.equal(tick(0.5), false)
  assert.equal(sources.length, stock + 1)
  me.boosting = false
  tick(0.52)
  me.boosting = true
  assert.equal(tick(0.54), true)
  stage.duck('warning')
  for (let i = 0; i < 600; i++) {
    race.cars.forEach((c, j) => {
      c.v = 50 + j
      c.s += c.v / 60
    })
    tick(0.56 + i / 60)
  }
  assert.equal(sources.length, stock + 1)
  assert.equal(oscillators.length, 5)
  stage.stop()
  assert.ok(!sources.at(-1).running)
})

test('no landing after a stall or pause, including a browser without StereoPanner', t => {
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('Offline')))
  const { ctx, sources, noise } = graph(false)
  const me = { ...car(), vy: -6, air: 0.38, v: 53, route: 1, s: 355, track: 'caldera' }
  const stage = createSoundstage(ctx, ctx.createGain(), noise)
  const stock = sources.length
  stage.update(me, null, 0)
  ctx.currentTime = 2
  me.air = 0
  stage.update(me, null, 2000)
  me.air = 0.2
  stage.update(me, null, 2100)
  stage.stop()
  me.air = 0
  stage.update(me, null, 2200)
  assert.equal(sources.length, stock)
  stage.stop()
})

function fieldProbe() {
  const motors = [],
    wakes = []
  function layer(list, node) {
    const layer = {
      pan: node.pan,
      input: { setPeriodicWave() {} },
      level: {
        setTargetAtTime(v) {
          layer.gain = v
        }
      },
      set(f, g) {
        layer.pitch = f
        layer.gain = g
      }
    }
    list.push(layer)
    return layer
  }
  const field = fieldVoice(
    {},
    {
      pan: () => ({ pan: {} }),
      tune: (p, v) => {
        p.value = v
      },
      osc: node => layer(motors, node),
      band: node => layer(wakes, node)
    },
    bank
  )
  return { field, motors, wakes }
}

test('a retired finisher cannot play a phantom engine and pass sound one lap later', () => {
  const length = TRACKS.lido.length
  const me = { ...car(), s: LAPS * length - 5, v: 47 }
  const other = { ...car(1), s: me.s + 8, x: 3, v: 64, finish: 215 }
  const race = { track: 'lido', cars: [me, other] }
  const { field, motors, wakes } = fieldProbe()
  field(me, race, 0, true)
  assert.ok(motors[0].gain > 0 && wakes[0].gain > 0)
  me.s -= length
  field(me, race, 0.1, false)
  assert.equal(motors[0].gain, 0)
  assert.equal(wakes[0].gain, 0)
  other.finish = null
  field(me, race, 0.2, true)
  assert.ok(motors[0].gain > 0 && wakes[0].gain > 0)
})

test('a fast pass crosses the correct speaker once even if the two ranks flicker', () => {
  const me = { ...car(), s: 75, v: 47 }
  const other = { ...car(1), s: 71, x: 3, v: 64 }
  const race = { track: 'lido', cars: [me, other] }
  const { field, motors, wakes } = fieldProbe()
  field(me, race, 0, true)
  const approach = motors[0].pitch
  assert.ok(motors[0].pan.value > 0.5)
  other.s = 76
  field(me, race, 0.29, false)
  assert.ok(wakes[0].gain > 0.24)
  assert.ok(motors[0].pitch < approach)
  other.s = 74
  field(me, race, 0.8, false)
  other.s = 76
  field(me, race, 0.9, false)
  assert.ok(wakes[0].gain < 0.1)
  other.s = me.s + 150
  field(me, race, 1, false)
  assert.equal(motors[0].gain, 0)
  assert.equal(wakes[0].gain, 0)
})

test('a late exhaust decode enters at current road speed with a crossfaded loop', async t => {
  let ready
  const bytes = new Promise(resolve => {
    ready = resolve
  })
  t.mock.method(globalThis, 'fetch', async () => ({ arrayBuffer: () => bytes }))
  const { ctx, sources, noise } = graph()
  const buffer = { numberOfChannels: 1, sampleRate: 48000, length: 24000 }
  const pcm = Float32Array.from({ length: buffer.length }, (_, i) =>
    Math.sin((2 * Math.PI * i * 240) / 48000)
  )
  buffer.getChannelData = () => pcm
  ctx.decodeAudioData = async () => buffer
  const stage = createSoundstage(ctx, ctx.createGain(), noise)
  stage.update({ ...car(), model: 'pursuit', v: 60 }, null, 0)
  ready(new ArrayBuffer(1))
  await new Promise(resolve => setImmediate(resolve))
  const exhaust = sources.at(-1)
  assert.equal(exhaust.buffer, buffer)
  assert.ok(exhaust.running && exhaust.loop)
  assert.ok(exhaust.playbackRate.value > 1.1)
  assert.ok(Math.abs(pcm.at(-1) - pcm[Math.round(exhaust.loopStart * buffer.sampleRate)]) < 0.04)
  stage.stop()
})

test('the first menu click works before warm-up and a late join initializes the racing graph once', t => {
  const { ctx, sources, oscillators } = graph()
  ctx.state = 'running'
  const idle = []
  function install(name, value) {
    const desc = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (desc) Object.defineProperty(globalThis, name, desc)
      else delete globalThis[name]
    })
  }
  install('window', {
    AudioContext: function () {
      return ctx
    }
  })
  install('document', { hidden: false, addEventListener() {} })
  install('requestIdleCallback', callback => idle.push(callback))
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('Offline')))
  // Simulate a slow native wave builder and input between each slice.
  let elapsed = 0
  t.mock.method(performance, 'now', () => (elapsed += 7))
  const waves = t.mock.method(ctx, 'createPeriodicWave')
  const audio = createAudio()
  assert.equal(audio.unlock(), ctx)
  audio.unlock()
  audio.play('click')
  assert.equal(idle.length, 1)
  for (let i = 0; i < 3; i++) idle.shift()()
  assert.equal(idle.length, 1)
  assert.equal(waves.mock.callCount(), 1)
  assert.equal(oscillators.length, 1)
  audio.mute(true)
  audio.update(car(), null, 0)
  assert.equal(oscillators.length, 1)
  audio.mute(false)
  audio.update(car(), null, 50)
  assert.equal(oscillators.length, 6)
  const count = sources.length
  while (idle.length) idle.shift()()
  assert.equal(sources.length, count)
  assert.equal(waves.mock.callCount(), Object.keys(bank).length + 1)
  assert.equal(oscillators.length, 6)
  audio.stop()
})

test('a grade changes load while keeping speed and gear, and contact releases in flight', t => {
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('Offline')))
  function run(pitch, air = 0, model = 'pack') {
    const { ctx } = graph()
    const motors = []
    const layer = () => {
      const voice = {
        input: ctx.createOscillator(),
        set(hz, level) {
          voice.pitch = hz
          voice.level = level
        }
      }
      return voice
    }
    const layers = {
      pan: ctx.createGain,
      gain: ctx.createGain,
      band: layer,
      source: ctx.createBufferSource,
      osc() {
        const voice = layer()
        motors.push(voice)
        return voice
      }
    }
    const engine = engineVoice(ctx, ctx.createGain(), layers, bank)
    const me = Object.freeze({ ...car(), v: 52, air, model })
    engine(me, 0.8, true, pitch)
    return motors[0]
  }
  for (const model of MODELS) {
    const climb = run(0.12, 0, model)
    const coast = run(-0.12, 0, model)
    assert.equal(climb.pitch, coast.pitch)
    assert.ok(climb.level > coast.level)
    assert.equal(run(0.12, 1, model).level, run(-0.12, 1, model).level)
  }
})

test('tyre profiles follow the rendered deck on later laps and the inside route', () => {
  const found = new Set()
  for (const track of Object.values(TRACKS)) {
    for (const { route, start, end, surface } of splitStreets(track, roadSections(track))) {
      const pose = { s: track.length + (start + end) / 2, route }
      const profile = roadProfile(track, pose)
      assert.ok(profile)
      assert.equal(profile, tyreProfiles[surface])
      found.add(profile)
    }
    const start = { delta: 'arena', vale: 'piazza', spire: 'shale', caldera: 'shale' }
    assert.equal(roadProfile(track, { s: -1, route: 9 }), tyreProfiles[start[track.id] ?? 'asphalt'])
  }
  assert.deepEqual(found, new Set(Object.values(tyreProfiles)))
})

test('slides follow the contact material through a shortcut, across a bridge and into the sand', () => {
  const { ctx, sources, noise } = graph()
  const layers = buildLayers(ctx, noise)
  const bands = new Map()
  const band = layers.band
  layers.band = (out, q, offset) => {
    const filter = band(out, q, offset)
    bands.set(q, filter)
    return filter
  }
  const update = roadVoice(ctx, ctx.createGain(), layers, noise)
  const count = sources.length
  const slide = (track, s, patch = {}) => {
    const me = { ...car(), track, s, v: 48, drifting: true, ...patch }
    update(me, 1, true, TRACKS[track])
    const grit = bands.get(1.05)
    return {
      squeal: bands.get(31).level.value,
      grit: grit.level.value,
      hz: grit.level.value ? grit.input.frequency.value : null
    }
  }

  const stone = slide('lido', 713.9)
  assert.ok(stone.squeal > 0 && stone.grit === 0)
  const beach = slide('lido', 714)
  assert.ok(beach.squeal < stone.squeal * 0.1 && beach.grit > 0)
  assert.deepEqual(slide('lido', TRACKS.lido.length + 857), beach)
  assert.deepEqual(slide('lido', 714, { route: 9 }), beach)
  assert.deepEqual(slide('lido', 858), stone)
  assert.deepEqual(slide('vale', 3610, { muddy: true, x: 7.8 }), stone)
  assert.ok(slide('lido', 234, { muddy: true, x: 3.8 }).squeal < stone.squeal * 0.1)
  assert.ok(slide('delta', 90).squeal < stone.squeal / 4)
  assert.ok(slide('vale', 712).squeal < stone.squeal / 4)
  assert.deepEqual(slide('caldera', 320, { route: 1 }), stone)
  assert.ok(slide('caldera', 320).grit > 0)
  const forest = slide('spire', 650, { route: 1 })
  assert.ok(forest.squeal < slide('spire', 650).squeal)
  const ash = slide('caldera', 2643, { x: -4.4, muddy: true })
  const sand = slide('caldera', 172, { x: -0.6, muddy: true })
  const scree = slide('spire', 2036, { x: -3.2, muddy: true })
  assert.ok(ash.hz < sand.hz && sand.hz < scree.hz)
  assert.deepEqual(slide('spire', 1343, { x: -2.4, muddy: true }), scree)
  assert.deepEqual(slide('spire', 2036, { x: 4 }), stone)
  for (const extra of [{ chassis: 'hover' }, { air: 0.15 }, { v: 0 }]) {
    const air = slide('caldera', 2643, { x: -4.4, muddy: true, ...extra })
    assert.equal(air.squeal, 0)
    assert.equal(air.grit, 0)
  }
  assert.equal(sources.length, count)
})

test('an axle pair crosses more joints per second at speed, with a shorter gap between wheels', () => {
  const { ctx, noise, sources } = graph()
  let rear, level
  const layers = buildLayers(ctx, noise)
  const makeGain = layers.gain
  layers.gain = (...args) => {
    const gain = makeGain(...args)
    level ??= gain
    return gain
  }
  const makeDelay = ctx.createDelay
  ctx.createDelay = () => (rear = makeDelay())
  const voice = jointVoice(ctx, ctx.createGain(), layers, noise)
  assert.equal(sources.length, 1)
  const loop = sources[0]
  assert.ok(loop.loop)
  const profile = tyreProfiles.steel
  voice(profile, 27, 0.6, 0, true)
  assert.equal(rear.delayTime.value, WHEELBASE / 27)
  assert.equal(loop.playbackRate.value, 27 / (5 * profile.gap))
  assert.equal(level.gain.value, profile.hit * 0.6)
  voice(profile, 54, 1, 0.2, false)
  assert.equal(rear.delayTime.value, WHEELBASE / 54)
  assert.equal(loop.playbackRate.value, 54 / (5 * profile.gap))
  voice(tyreProfiles.pier, 39, 1, 0.4, false)
  assert.equal(rear.delayTime.value, WHEELBASE / 39)
  voice(profile, 55, 0, 0.5, false)
  assert.equal(level.gain.value, 0)
  voice(tyreProfiles.asphalt, 55, 1, 0.6, false)
  assert.equal(level.gain.value, 0)
  assert.equal(sources.length, 1)
})
