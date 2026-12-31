import { TRACKS, trackFor } from '../shared/track.js'
import { schedule, summarize, TIERS } from './benchmark-stats.js'
import { gpuName } from './stats.js'

const $ = id => document.getElementById(id)
const params = new URLSearchParams(location.search)
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
// Each renderer and circuit runs in its own frame. Removing it returns all
// graphics memory before the next one starts.
if (params.has('circuit')) child()
else panel()

async function child() {
  try {
    parent.postMessage({ benchmark: 'result', value: await measure() }, location.origin)
  } catch (error) {
    console.error(error)
    parent.postMessage({ benchmark: 'result', value: { error: String(error?.message ?? error) } }, location.origin)
  }
}

async function measure() {
  const opened = performance.now()
  const id = trackFor(params.get('circuit')).id
  const engine = params.get('engine')
  const say = text => parent.postMessage({ benchmark: 'status', text }, location.origin)
  say('Loading ' + trackFor(id).name)
  const [{ createWorld }, { graphics }, { viewport }, { createRace }] = await Promise.all([
    import('./world.js'),
    import('./graphics.js'),
    import('./race-display.js'),
    import('../shared/sim.js')
  ])
  const canvas = document.createElement('canvas')
  canvas.id = 'scene'
  document.body.prepend(canvas)
  let reason
  const gpu = await graphics(canvas, engine === 'webgpu' ? '1' : '0', why => (reason = why))
  if (engine === 'webgpu' && !gpu) return { skipped: reason }
  const display = { size: viewport(), instruments: [], showNames: false, onResize() {}, grid() {}, place() {} }
  const world = createWorld(document.getElementById('scene'), gpu, true, undefined, display)
  const driver = { name: 'Lido', id: 'id', track: id, model: 'pack', power: 'pack' }
  const race = createRace([driver], id)
  const configure = quality => world.configure({ quality, reducedMotion: false, camera: 'chase' })
  configure('auto')
  world.customize(driver)
  world.setup(race, 'id', true)

  const gl = gpu ? null : document.getElementById('scene').getContext('webgl2')
  const pixel = new Uint8Array(4)
  // Wait until the GPU has really finished, not only accepted, the work.
  const finish = gpu
    ? () => gpu.renderer.backend.device.queue.onSubmittedWorkDone()
    : () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  const length = trackFor(id).length
  function place(s, time) {
    for (const [j, c] of race.cars.entries()) Object.assign(c, { s: s + 8 * j, v: 60, boosting: j % 2 === 1 })
    race.time = time
  }
  // Software drivers can refuse a frame while one is in flight.
  async function draw(dt = 1 / 60) {
    while (world.render(dt, race, race.cars[0], false, dt) !== true) await nextFrame()
  }
  const stations = Array.from({ length: 6 }, (_, i) => 60 + (i * (length - 200)) / 6)

  place(20, 0)
  // Load like a real race: warm shaders and textures, then three settled
  // pictures of the grid. Freezes after this point would reach the player.
  for (let n = 0; n < 3; ) {
    if (world.render(1 / 60, race, race.cars[0], false, 1 / 60) === true) {
      while (!world.drawComplete()) await nextFrame()
      n++
    } else await nextFrame()
    say(trackFor(id).name + ' · ' + world.loadingStatus('race')[0])
  }
  const loadMs = Math.round(performance.now() - opened)
  race.gridTicks = 0
  let time = 10
  // Normal play comes first, while nothing on the road has been drawn yet.
  // One picture per refresh with frame pacing in charge.
  configure('auto')
  world.pin(null)
  async function drive(seconds, title) {
    const times = []
    const sizes = new Set()
    const freezes = []
    const from = await nextFrame()
    let last = from,
      s = 60
    while (last - from < seconds * 1000) {
      const now = await nextFrame()
      const dt = Math.min(0.1, (now - last) / 1000)
      s = (s + 60 * dt) % (length - 120)
      place(s, (time += dt))
      if (world.render(dt, race, race.cars[0], false, dt) === true) {
        times.push(now - last)
        if (now - last > 50) freezes.push([+((now - from) / 1000).toFixed(1), Math.round(now - last)])
        last = now
      }
      sizes.add(world.resolution.scene.join('×'))
      say(`${title} · ${Math.max(0, Math.ceil(seconds - (now - from) / 1000))} s left`)
    }
    return { ...summarize(times), sizes: [...sizes], freezes: freezes.length, freezesAt: freezes.slice(0, 40) }
  }
  const adaptive = await drive(20, trackFor(id).name + ' · normal play')
  // The second lap of the same road shows which freezes were first-use only.
  const again = await drive(20, trackFor(id).name + ' · same road again')

  // Visit every place once so streamed textures and shaders are ready.
  const tiers = new Map(TIERS.map(tier => [tier.key, { batches: [], size: null }]))
  const use = tier => {
    configure(tier.quality ?? 'auto')
    world.pin(tier.pin ?? null)
  }
  const batch = 4
  for (const [n, tier] of schedule().entries()) {
    say(`${trackFor(id).name} · ${engine === 'webgpu' ? 'WebGPU' : 'WebGL'} · ${tier.label} · ${n + 1}/${2 * TIERS.length}`)
    use(tier)
    const result = tiers.get(tier.key)
    for (const s of stations) {
      place(s, (time += 1))
      await draw()
      await finish()
      await nextFrame()
    }
    const deadline = performance.now() + 8000
    for (const s of stations) {
      if (performance.now() > deadline) break
      for (let i = 0; i < 24; i += batch) {
        const start = performance.now()
        for (let j = 0; j < batch; j++) {
          place(s + i + j, (time += 1 / 60))
          await draw()
        }
        await finish()
        // The first batch at a new place still uploads what it reveals.
        if (i) result.batches.push((performance.now() - start) / batch)
        if (performance.now() > deadline) break
      }
      // Let the status line paint and the browser present a picture.
      await nextFrame()
    }
    result.size = world.resolution
  }

  configure('auto')
  world.pin(null)
  const heat = []
  if (params.has('heat'))
    for (let i = 0; i < 10; i++) heat.push(await drive(30, `Heat test ${i + 1}/10`))
  return {
    gpu: gpuName(world.gpuName),
    software: world.software,
    tiers: Object.fromEntries([...tiers].map(([key, t]) => [key, { ...summarize(t.batches), ...t.size }])),
    loadMs,
    adaptive,
    again,
    ...(heat.length ? { heat } : {})
  }
}

function panel() {
  const main = document.querySelector('main')
  main.hidden = false
  const status = $('status')
  let interrupted, running
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) interrupted ??= status.textContent || 'at the start'
  })
  const run = (circuit, engine, heat) =>
    new Promise(resolve => {
      const frame = document.createElement('iframe')
      frame.src = '?' + new URLSearchParams({ circuit, engine, ...(heat ? { heat: 1 } : {}) })
      const listen = ({ source, origin, data }) => {
        if (source !== frame.contentWindow || origin !== location.origin) return
        if (data.benchmark === 'status') status.textContent = data.text
        if (data.benchmark !== 'result') return
        removeEventListener('message', listen)
        frame.remove()
        resolve(data.value)
      }
      addEventListener('message', listen)
      document.body.append(frame)
    })
  $('run').onclick = async () => {
    const full = document.querySelector('[name=length]:checked').value === 'full'
    await document.documentElement.requestFullscreen?.().catch(() => {})
    // The window settles into its full size over a short animation.
    await new Promise(resolve => setTimeout(resolve, 1200))
    interrupted = undefined
    running = true
    main.hidden = true
    status.hidden = false
    const report = {
      build: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'local',
      browser: navigator.userAgent,
      cores: navigator.hardwareConcurrency,
      memory: navigator.deviceMemory,
      window: [innerWidth, innerHeight],
      pixelRatio: devicePixelRatio,
      runs: []
    }
    const circuits = full ? Object.keys(TRACKS) : ['lido', 'vale']
    for (const circuit of circuits) {
      for (const engine of ['webgpu', 'webgl']) {
        const heat = $('sustained').checked && circuit === circuits[0] && engine === 'webgpu' && navigator.gpu
        report.runs.push({ circuit, engine, ...(await run(circuit, engine, heat)) })
      }
    }
    running = false
    report.interrupted = interrupted ?? false
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    status.hidden = true
    main.hidden = false
    show(report)
  }
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('report').value)
      $('copied').textContent = 'Copied'
    } catch {
      $('report').select()
      $('copied').textContent = 'Press Ctrl+C or Cmd+C to copy'
    }
  }
}

function show(report) {
  const table = document.createElement('table')
  const row = (cells, tag = 'td') => {
    const tr = table.insertRow()
    for (const text of cells) tr.appendChild(document.createElement(tag)).textContent = text
  }
  row(['Circuit', 'Renderer', 'Test', 'Drawn → shown', 'ms per frame', 'Slow (95%)', 'FPS'], 'th')
  for (const run of report.runs) {
    const base = [trackFor(run.circuit).name, run.engine === 'webgpu' ? 'WebGPU' : 'WebGL']
    if (!run.tiers) {
      row([...base, run.skipped ? 'Skipped. ' + run.skipped : 'Failed. ' + run.error])
      continue
    }
    for (const { key, label } of TIERS) {
      const t = run.tiers[key]
      row([...base, label, t.scene.join('×') + ' → ' + t.output.join('×'), t.ms, t.p95, Math.round(t.fps)])
    }
    const live = (label, t) => row([...base, label, t.sizes.join(', '), t.ms, t.p95, Math.round(t.fps)])
    live(`Normal play, ${run.adaptive.freezes} freezes`, run.adaptive)
    live(`Same road again, ${run.again.freezes} freezes`, run.again)
    row([...base, 'Loading', '', '', '', (run.loadMs / 1000).toFixed(1) + ' s'])
    for (const [i, t] of (run.heat ?? []).entries()) live(`Heat test, minute ${(i + 1) / 2}`, t)
  }
  $('results').replaceChildren(table)
  if (report.interrupted) $('results').prepend(`The page was hidden during “${report.interrupted}”, so numbers from there on are not reliable. `)
  $('report').value = JSON.stringify(report)
  $('done').hidden = false
}
