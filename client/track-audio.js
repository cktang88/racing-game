import { asset } from './assets.js'
import { formation } from './formation.js'
import { scoop } from './lido-scoop.js'
import { mareaVoice } from './lido-marea-audio.js'
import { expressOrigin, oreLine, oreTravel, shuttle } from './rail.js'
import { sceneTime } from './scene-time.js'

const { sin, cos, min, max, abs, hypot } = Math
const clamp = (x, a, b) => max(a, min(b, x))
const soundSpeed = 343
// Each six-second loop has 200 ms of matching handles either side for
// codec pre-roll, browser resampling and fractional playback positions.
const loops = {
  vale: { start: 6.6, gain: 0.82, bands: [[330, 0.9, 4], [1300, 1, -5]] },
  spire: { start: 0.2, gain: 0.75, bands: [[300, 1, 3], [1700, 1, -8]] },
  delta: { start: 6.6, gain: 0.8, bands: [[190, 0.85, 4], [900, 1.2, -7]] },
  lido: {
    start: 0.2,
    gain: 10 ** (4 / 20),
    bands: [
      [520, 0.9, 5],
      [1450, 1, 4]
    ]
  },
  caldera: { start: 6.6, gain: 10 ** (2.5 / 20), bands: [[480, 0.8, 3]] },
  nami: {
    start: 13,
    gain: 10 ** (3.5 / 20),
    bands: [
      [580, 0.8, 6],
      [1050, 1.4, 4]
    ]
  }
}

function range(p, ear, lift) {
  return hypot(p.x - ear.x, p.y - ear.y - lift, p.z - ear.z)
}

// Emit only the closest section of each train. One mono emitter moves in
// the driver's frame regardless of camera zoom, route or lap number.
export function passSound(p, track, t, car, ear, ages) {
  const lift = (car.lift || 0) + 1.1
  let reach, radius, gain, pitch
  if (track.id === 'lido') {
    const water = ages?.scoop != null
    const flight = water ? scoop : formation
    if (ages !== undefined) t = water ? ages.scoop : ages?.faro
    if (t == null || !flight(t, p)) return false
    reach = water ? 232 : 335
    const d = range(p, ear, lift)
    if (d > reach * 1.6) return false
    // At 180 m the visible team has moved almost 50 m by the time its
    // roar reaches the road. Refine once for the receding side.
    flight(t - d / soundSpeed, p)
    if (!flight(t - range(p, ear, lift) / soundSpeed, p)) return false
    radius = water ? 57 : 81
    gain = water ? 0.65 * clamp(7 - t, 0, 1) : 0.91
    pitch = water ? 1 : 0.93
  } else if (track.id === 'caldera') {
    if (abs(track.gap(car.s - oreLine.station)) > 186) return false
    const origin = track.sample(oreLine.station)
    const along = oreTravel(t)
    const axisX = cos(origin.heading),
      axisZ = sin(origin.heading)
    p.x = origin.x
    p.y = origin.y + oreLine.deck + 0.82
    p.z = origin.z
    // Wagons repeat every spacing. Let each pair of bogies resonate
    // in succession as the wheelsets pass the bridge centre.
    const gap = abs(along - Math.round(along / oreLine.spacing) * oreLine.spacing)
    const pulse = Math.exp(-(((gap - 3.19) / 0.83) ** 2))
    gain = 0.4 + 0.23 * pulse
    pitch = 0.83
    p.vx = -axisX * oreLine.speed
    p.vz = -axisZ * oreLine.speed
    p.vy = 0
    reach = 118
    radius = 40
  } else if (track.id === 'nami') {
    if (abs(ear.x - expressOrigin[0]) > 120 || abs(ear.z - expressOrigin[2]) > 165) return false
    shuttle(p, t)
    p.x = expressOrigin[0]
    p.y = expressOrigin[1] + 15.7
    p.z = expressOrigin[2] + p.surge
    p.vx = p.vy = 0
    p.vz = p.speed
    const throttle = min(1, abs(p.speed) / 13)
    gain = 0.52 + 0.36 * throttle
    pitch = 0.68 + 0.44 * throttle
    radius = 38
    reach = 112
  } else if (track.id === 'vale' || track.id === 'delta') {
    const [first, second] = track.id === 'vale' ? [2580, 3898] : [2070, 4970]
    const station = track.local(car.s) < (first + second) / 2 ? first : second
    if (abs(track.gap(car.s - station)) > 86) return false
    const cart = track.sample(station, station === first ? 4 : -4)
    p.x = cart.x
    p.y = cart.y + 1
    p.z = cart.z
    p.vx = p.vy = p.vz = 0
    radius = 20
    reach = 83
    gain = 0.42 + 0.08 * sin(13 * t)
    pitch = 0.71
  } else if (track.id === 'spire') {
    const station = track.local(car.s) > 2100 ? 2198 : 2000
    if (abs(track.gap(car.s - station)) > 118) return false
    const anchor = track.sample(station, 11.6)
    p.x = anchor.x
    p.y = anchor.y + 14
    p.z = anchor.z
    p.vx = p.vy = p.vz = 0
    radius = 43
    reach = 118
    gain = 0.32 + 0.04 * sin(t)
    pitch = 0.69
  } else return false

  const d = range(p, ear, lift)
  if (!(d < reach)) return false
  const cs = cos(ear.heading),
    sn = sin(ear.heading)
  const dx = p.x - ear.x,
    dz = p.z - ear.z,
    dy = p.y - ear.y - lift
  const side = dx * cs + dz * sn,
    front = dx * sn - dz * cs
  // Source and observer velocities toward each other, in metres/second.
  const approach = -(dx * p.vx + dz * p.vz + dy * p.vy) / max(1, d)
  const listen = (front * car.v + side * (car.vx || 0) + dy * (car.vy || 0)) / max(1, d)
  const doppler = clamp((soundSpeed + listen) / (soundSpeed - approach), 0.74, 1.38)
  p.pan = clamp(side / hypot(side, dy, 0.55 * front, 3), -0.87, 0.87)
  p.rate = pitch * doppler
  const u = min(1, (reach - d) / (reach * 0.48))
  p.level = (gain * u * u * (3 - 2 * u)) / (1 + (d / radius) ** 2)
  return true
}

export function trackVoice(ctx, mix, layers) {
  const pan = layers.pan(mix)
  const pose = {}
  const propellers = mareaVoice(ctx, mix, layers)
  let data, voice, level, circuit, last
  fetch(asset('/Flypast.mp3'))
    .then(r => r.arrayBuffer())
    .then(bytes => ctx.decodeAudioData(bytes))
    .then(buffer => {
      if (buffer.duration >= 19.1) data = buffer
    })
    .catch(() => {})
  function release(time) {
    if (!voice) return
    // Fade before cutting the source. A seek or a camera switch may
    // reach the next position immediately, while this sound is audible.
    level.gain.setTargetAtTime(0, time, 0.012)
    voice.stop(time + 0.06)
    voice = null
  }
  function update(me, race, time, fresh, track, ear, calm, ages) {
    const water = track.id === 'lido' && ages?.scoop != null
    if (!water && !data) return propellers(null, time)
    const t = race && sceneTime(race, 0, 0)
    const audible = race && !(calm && track.id === 'lido') && passSound(pose, track, t, me, ear, ages)
    const selected = race?.watchScene?.kind === 'scoop' && race.watchScene.car === me.id
    propellers(water && audible && (!race.replay || selected) ? pose : null, time, fresh)
    if (water || !audible) return release(time)
    const { start, gain, bands } = loops[track.id]
    if (voice && (track.id !== circuit || fresh || t < last || t - last > 0.5)) release(time)
    if (!voice) {
      voice = ctx.createBufferSource()
      voice.buffer = data
      voice.loop = true
      voice.loopStart = start
      voice.loopEnd = start + 6
      level = layers.gain(pan)
      const envelope = level
      voice.onended = () => envelope.disconnect()
      // Restore the middle of the sound after changing pitch. The
      // upper harmonics of a warning must still cut through in mono.
      let bus = voice
      for (const [hz, q, db] of bands) {
        const filter = ctx.createBiquadFilter()
        filter.type = 'peaking'
        filter.frequency.value = hz
        filter.Q.value = q
        filter.gain.value = db
        bus = bus.connect(filter)
      }
      bus.connect(level)
      voice.playbackRate.value = pose.rate
      voice.start(time, start + (t % 6))
      circuit = track.id
      fresh = true
    } else layers.tune(voice.playbackRate, pose.rate, time, 0.037, false)
    if (pan.pan) layers.tune(pan.pan, pose.pan, time, 0.032, fresh)
    // A driver stopped right under the bridge still needs to hear an attack.
    level.gain.setTargetAtTime(min(0.68, pose.level * gain), time, fresh ? 0.045 : 0.024)
    last = t
  }
  update.stop = () => {
    propellers(null, ctx.currentTime)
    release(ctx.currentTime)
  }
  return update
}
