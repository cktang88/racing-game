// Driven by scripts/webgpu.mjs using the game's HTML and rendering modules.
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow/latin-900.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-900.css'
import '../client/style.css'
import { raceBuilds, buildParts } from '../client/race-builds.js'
import { createWorld } from '../client/world.js'
import { graphics } from '../client/graphics.js'
import { createRace, stepRace } from '../shared/sim.js'
import { trackFor } from '../shared/track.js'
import { createHUD } from '../client/hud.js'
import { home, tools } from '../client/menu.js'

const el = id => document.getElementById(id)
const canvas = el('scene')
const gpu = await graphics(canvas)
// SwiftShader can discard WebGPU's presentation surface before the browser
// captures the DOM. Read the submitted canvas in this task and let Chromium
// composite that exact frame under the game's HTML overlays.
const frame = new Image()
frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'
canvas.after(frame)
canvas.style.visibility = 'hidden'
if (!gpu) throw new Error('No WebGPU adapter')
// A Three.js WebGPU PassNode renders once per renderer frame. Our test
// intentionally takes several exposures within one browser callback.
gpu.renderer.frameAutoUpdate = false
const device = gpu.renderer.backend.device
device.addEventListener('uncapturederror', e => console.error(e.error.message))
if (location.search.includes('ao=1')) {
  const hasFeature = gpu.renderer.hasFeature.bind(gpu.renderer)
  gpu.renderer.hasFeature = f => f !== 'rg11b10ufloat-renderable' && hasFeature(f)
}
const world = createWorld(canvas, gpu)
const track = trackFor(new URLSearchParams(location.search).get('circuit'))
const race = createRace([{ id: 'me', name: 'Vita', color: '#ffad05', power: 'pack', decal: 'sun' }], track.id)
const me = race.cars[0]
const hud = createHUD(el('hud'))
world.customize(me)
world.setup(race, me.id)
el('loading').hidden = true
home(me)
let ticks = 0
window.renderSample = async (count, quality, mode) => {
  gpu.renderer.updateFrame(1 / 60)
  const driving = count > 0
  if (mode === 'restart') world.setup(race, me.id)
  world.configure({ camera: 'chase', quality: mode === 'ultra' ? 'ultra' : 'auto', reducedMotion: false })
  gpu.adapt(quality)
  document.body.dataset.view = driving ? 'race' : 'home'
  el('menu').hidden = el('wash').hidden = driving
  el('hud').hidden = el('tags').hidden = !driving
  tools(me, driving, false)
  if (driving) {
    for (let i = 0; i < count; i++) {
      ++ticks
      const ramp = track.ramps[0]
      const steer =
        me.s < 75 || me.s > ramp.s
          ? 0
          : Math.max(-1, Math.min(1, (ramp.x - me.x) * 0.46 + track.sample(me.s + 8).curvature * 26))
      stepRace(race, { me: { gas: true, steer, boost: ticks > 90 && ticks < 185 } })
      if (mode === 'jump' && me.air && me.lift > 2.5 && me.vy < 0) break
    }
    hud.update(race, me, ticks)
    world.render(1 / 60, race, me)
  } else
    while (world.render(1 / 60) === false) {
      await new Promise(resolve => setTimeout(resolve, 20))
      gpu.renderer.updateFrame(1 / 60)
    }
  frame.src = canvas.toDataURL()
  if (frame.src.length < 60000) throw new Error('Empty WebGPU frame')
  await frame.decode()
  await device.queue.onSubmittedWorkDone()
  await document.fonts.ready
  // WebGPU render.calls accumulates render() invocations across frames.
  // updateFrame() resets the per-frame draw and triangle counters.
  const { drawCalls, triangles } = world.stats.render
  return { calls: drawCalls, triangles, ticks, quality, item: me.item, height: me.lift }
}

// Run the same body, wheel and graphics choices through the regular race
// pass after switching from the studio. Keep the actual running order.
window.raceBuildSample = async id => {
  Object.assign(me, buildParts(raceBuilds[id]))
  world.fullView(false)
  world.customize({ ...me, track: track.id })
  const view = await window.renderSample(1, 1, 'restart')
  return { ...view, model: me.model, chassis: me.chassis }
}

// Test both render targets, including readback of the unpreserved surface.
// A uniformly black PNG can still be tens of kilobytes after compression.
window.photographBuild = async () => {
  const { inspectPhoto } = await import('./car-photo.js')
  for (const id of ['tools', 'menu', 'tags', 'wash', 'hud']) el(id).hidden = true
  world.fullView(true)
  const draw = () => {
    gpu.renderer.updateFrame(1 / 60)
    return world.render(1 / 60, null, null, true)
  }
  while (draw() === false) await new Promise(resolve => setTimeout(resolve, 32))
  const recording = world.photograph()
  // More frames may be needed if an asynchronous light map arrives.
  for (let i = 0; i < 12; i++) draw()
  const shot = await Promise.race([
    recording,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Photograph stalled')), 30000))
  ])
  const photo = URL.createObjectURL(shot)
  frame.src = photo
  try {
    await frame.decode()
    const large = await inspectPhoto(photo)
    const small = await inspectPhoto(await world.portrait())
    const repeats = Array.from({ length: 120 }, draw).filter(value => value === true).length
    return { large, small, repeats }
  } finally {
    URL.revokeObjectURL(photo)
  }
}

// The WebGPU shadow node for a cutout wrap used to read custom ink from
// its temporary depth material. Exercise the shadow and reflection passes
// and make sure a second build gets its own ink.
window.inkSample = async (accent, simple) => {
  world.configure({ camera: 'chase', reducedMotion: true, quality: 'ultra' })
  world.customize({
    ...me,
    track: track.id,
    color: '#202539',
    model: simple ? 'pack' : 'estate',
    chassis: simple ? 'street' : 'lift',
    wheelStyle: simple ? 'factory' : 'lace',
    rims: '#e5ba78',
    aero: 'clean',
    livery: simple ? 'stripes' : 'tide',
    decal: simple ? 'none' : 'koi',
    accent
  })
  world.inspect(simple ? 'hero' : 'wheel')
  gpu.renderer.updateFrame(1 / 60)
  world.render(1 / 60, null, null, true)
  frame.src = canvas.toDataURL()
  await frame.decode()
  await device.queue.onSubmittedWorkDone()
  const plate = document.createElement('canvas')
  plate.width = 320
  plate.height = 180
  const ctx = plate.getContext('2d')
  ctx.drawImage(frame, 0, 0, 320, 180)
  const { data } = ctx.getImageData(0, 0, 320, 180)
  let warm = 0,
    cool = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] - data[i + 2] > 70) warm++
    if (data[i + 2] - data[i] > 70) cool++
  }
  return { warm, cool }
}
