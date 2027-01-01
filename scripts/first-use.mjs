// Find freezes waiting to happen. Drive whole laps on WebGPU and list the
// shaders, textures and buffers the graphics device first needs after GO.
// TIERS=1 switches Adaptive every three seconds. WAIT=1 disables only the
// game timeout to diagnose incomplete work on a software adapter.
// node scripts/first-use.mjs [circuit] [seconds] [step in ticks]
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const [circuit = 'lido', seconds = '60', step = '8'] = process.argv.slice(2)
if (!Number.isInteger(+step) || +step <= 0 || !(+seconds > 0)) throw new Error('Invalid duration or tick step')
const page = `<!doctype html><meta charset="utf-8"><link rel=icon href="data:,"><body><canvas id="scene"></canvas><script type="module">
import { createWorld } from '/client/world.js'
import { graphics } from '/client/graphics.js'
import { createRace, stepRace } from '/shared/sim.js'
import { trackFor } from '/shared/track.js'
import { driverShow } from '/client/course-cues.js'
import { driver } from '/scripts/drive-inputs.mjs'
const canvas = document.getElementById('scene')
const gpu = await graphics(canvas, '1', console.error)
const { viewport } = await import('/client/race-display.js')
const display = { size: viewport(), instruments: [], showNames: false, onResize() {}, grid() {}, place() {} }
// Keep hold of the scene so that a late shader can be traced to its mesh.
const built = []
const wait = ${process.env.WAIT === '1'}
const log = window.firstUse
let warmed
const compile = gpu.compile
gpu.compile = (...args) => {
  if (wait) args[4] = () => true
  const start = performance.now(), ready = (warmed = compile(...args))
  const done = how => window.firstUse.compiled.push(how + ' after ' + Math.round(performance.now() - start) + ' ms')
  ready.then(() => done('finished'), error => done('FAILED ' + error.stack))
  return ready
}
const backend = gpu.renderer.backend, create = backend.createRenderPipeline
backend.createRenderPipeline = function (r, promises) {
  const { object: o, material: m, pipeline } = r
  const names = []
  for (let p = o; p && names.length < 4; p = p.parent) if (p.name) names.push(p.name)
  const now = {
    state: backend.getRenderCacheKey(r), vertex: pipeline.vertexProgram.code, fragment: pipeline.fragmentProgram.code
  }
  const key = (m.name || m.type) + '_' + m.id
  if (window.firstUse.at) {
    // Identical shaders are shared, so compare with the closest one we had.
    let best, least = Infinity
    for (const was of built) {
      const gap = 1000 * (was.vertex !== now.vertex) + 2000 * (was.fragment !== now.fragment) + (was.state !== now.state) + 500 * (was.type !== m.type)
      if (gap < least) { least = gap; best = was }
    }
    const lines = (a, b) => { const x = a.split(String.fromCharCode(10)), y = new Set(b.split(String.fromCharCode(10))); return x.filter(l => !y.has(l)).slice(0, 6).join(' ⏎ ') }
    window.firstUse.late.push([window.firstUse.at[1] + ' m', key, names.join(' < ') || o.type,
      '· closest', best.key, best.where,
      best.state !== now.state ? '· state ' + best.state + ' -> ' + now.state : '',
      best.vertex !== now.vertex ? '· vertex ' + lines(now.vertex, best.vertex) : '',
      best.fragment !== now.fragment ? '· fragment ' + lines(now.fragment, best.fragment) : ''].join(' '))
  }
  built.push({ ...now, key, where: names.join(' < ') || o.type, type: m.type })
  return create.call(this, r, promises)
}
const world = createWorld(canvas, gpu, true, driverShow(), display)
display.presenting = () => {
  const [label, value, phase] = world.loadingStatus('race')
  if (phase === 'shaders' && log.stages.at(-1)?.[0] !== label)
    log.stages.push([label, value, Math.round(performance.now())])
}
const track = trackFor(${JSON.stringify(circuit)})
const race = createRace([{ id: 'me', name: 'Vita', model: 'pack', power: 'pack' }], track.id, 'tour')
const me = race.cars[0], drive = driver('hunter', track, 7)
const pause = () => new Promise(r => setTimeout(r))
world.configure({ quality: 'auto', reducedMotion: false, camera: 'chase' })
world.customize(me)
world.setup(race, 'me', true)
for (let n = 0; n < 3; ) {
  if (world.render(1 / 60, race, me, false, 1 / 60) === true) { while (!world.drawComplete()) await pause(); n++ }
  await pause()
}
race.gridTicks = 0
if (wait) await warmed
log.beforeGo = log.compiled.length > 0
const levels = ${process.env.TIERS === '1' ? '[{ scale: 1 }, { scale: 0.6 }, { scale: 0.6, lean: true }, { scale: 0.75 }]' : '[{ scale: 1 }]'}
let level = -1
log.ready = performance.now()
let tick = 0
const end = ${Number(seconds)} * 60
while (tick < end && !me.finish) {
  const from = race.events.at(-1)?.id ?? 0
  for (let i = 0; i < ${Number(step)}; i++) { stepRace(race, { me: drive(tick, me, race) }); tick++ }
  log.at = [+(tick / 60).toFixed(1), Math.round(me.s), (me.s / track.length).toFixed(2)]
  race.gridTicks = tick
  for (const event of race.events) {
    if (event.id <= from || event.type === 'pass') continue
    const car = race.cars.find(c => c.id === event.car)
    if (event.type === 'impact' || event.type === 'scrape') {
      if (car && Math.abs(track.gap(event.s - me.s)) <= 175) world.impact(event, car, car === me)
    } else world.event(event, car)
  }
  const wanted = Math.floor(tick / 180) % levels.length
  if (wanted !== level) world.pin(levels[(level = wanted)])
  const begun = performance.now()
  while (world.render(${Number(step)} / 60, race, me, false, ${Number(step)} / 60) !== true) await pause()
  const cpu = Math.round(performance.now() - begun)
  await gpu.renderer.backend.device.queue.onSubmittedWorkDone()
  log.frames.push([...log.at, cpu, level, Math.round(performance.now() - begun)])
  await pause()
}
log.done = true
</script>`
const server = await createServer({
  cacheDir: 'artifacts/first-use/' + circuit,
  logLevel: 'error',
  plugins: [{ name: 'first-use', configureServer(vite) {
    vite.middlewares.use('/first-use.html', (_q, res) => { res.setHeader('Content-Type', 'text/html'); res.end(page) })
  } }],
  server: { host: '127.0.0.1', port: 0, hmr: false },
  optimizeDeps: { include: ['three', 'three/webgpu', 'three/tsl'] }
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
    '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-vulkan-surface']
})
try {
  // Few pixels keep a software GPU quick. Shaders don't depend on them.
  const tab = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 0.25 })
  const error = Promise.withResolvers()
  tab.on('pageerror', error.reject)
  tab.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 400)))
  await tab.addInitScript(() => {
    // Test the tier that a capable laptop gets, not this machine's own.
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 10 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 16 })
    const log = (window.firstUse = { at: null, rows: [], frames: [], late: [], compiled: [], stages: [], warm: {}, ready: 0, done: false })
    const note = (kind, label, bytes = 0, ms = 0) => {
      if (log.at) log.rows.push([...log.at, kind, label, bytes, ms])
      else { const w = (log.warm[kind] ??= [0, 0]); w[0]++; w[1] += bytes }
    }
    const wrap = (type, name, describe) => {
      const original = type.prototype[name]
      type.prototype[name] = function (...args) {
        const start = performance.now(), result = original.apply(this, args)
        const entry = describe(args, performance.now() - start)
        if (entry) note(...entry)
        return result
      }
    }
    wrap(GPUDevice, 'createRenderPipeline', ([d], ms) => ['shader', d.label || '', 0, ms])
    wrap(GPUDevice, 'createRenderPipelineAsync', ([d]) => ['shader async', d.label || ''])
    wrap(GPUDevice, 'createShaderModule', ([d], ms) => ['module', (d.label || ''), d.code.length, ms])
    wrap(GPUDevice, 'createTexture', ([d]) => ['texture', [d.label, d.format, JSON.stringify(d.size)].join(' ')])
    wrap(GPUDevice, 'createBuffer', ([d]) => d.size > 65536 && ['buffer', d.label || '', d.size])
    wrap(GPUQueue, 'writeTexture', ([t, data]) => ['pixels', t.texture.label + ' ' + t.texture.width + 'x' + t.texture.height, data.byteLength])
    wrap(GPUQueue, 'copyExternalImageToTexture', ([, t, s]) => ['image', t.texture.label + ' ' + t.texture.width + 'x' + t.texture.height, 4 * (s.width ?? s[0]) * (s.height ?? s[1])])
  })
  await tab.goto(server.resolvedUrls.local[0] + 'first-use.html')
  await Promise.race([error.promise, tab.waitForFunction(() => window.firstUse.done, null, { timeout: 1500000, polling: 500 })])
  const log = await tab.evaluate(() => window.firstUse)
  console.log(circuit, 'before GO', JSON.stringify(log.warm), 'loaded in', Math.round(log.ready / 1000) + ' s')
  console.log('warm-up', log.compiled.join(', ') || 'never finished', log.beforeGo ? 'before GO' : 'timed out')
  const stages = log.stages.filter(([label], i, stages) =>
    !/\d+\/\d+/.test(label) || !/\d+\/\d+/.test(stages[i + 1]?.[0]))
  console.log('stages', stages.map(([label, value]) => label + ' ' + value + '%').join(' → '))
  const total = {}
  for (const [, , , kind, , bytes] of log.rows) { const t = (total[kind] ??= [0, 0]); t[0]++; t[1] += bytes }
  console.log(circuit, 'after GO', JSON.stringify(total), 'until', log.at)
  // One line per moment and resource. Small repeated uploads are normal.
  const lines = new Map()
  for (const [t, s, lap, kind, label, bytes, ms] of log.rows) {
    const key = [t, kind, label].join('|')
    const line = lines.get(key) ?? { t, s, lap, kind, label, count: 0, bytes: 0, ms: 0 }
    line.count++
    line.bytes += bytes
    line.ms += ms
    lines.set(key, line)
  }
  for (const { t, s, lap, kind, label, count, bytes, ms } of lines.values())
    if (/shader|module|image/.test(kind) || bytes > 256 * 1024)
      console.log(`${t} s · ${s} m · lap ${lap} · ${kind} ×${count} ${label} ${bytes ? Math.round(bytes / 1024) + ' KB' : ''} ${ms > 2 ? ms.toFixed(0) + ' ms' : ''}`)
  // Ticks say how long our own code took, including Three building shaders.
  const slow = log.frames.toSorted((a, b) => b[3] - a[3])
  console.log('median frame', slow[slow.length >> 1]?.[3] + ' ms,', 'slowest', slow.slice(0, 8).map(f => `${f[3]} ms at ${f[1]} m level ${f[4]}`).join(', '))
  const wall = log.frames.toSorted((a, b) => b[5] - a[5])
  const tail = Math.floor(wall.length * .05)
  console.log('CPU p95', slow[tail]?.[3], 'ms, with GPU queue p95', wall[tail]?.[5], 'ms, worst', wall[0]?.[5], 'ms at', wall[0]?.[1], 'm')
  for (const line of log.late) console.log('late at', line)
} finally {
  await browser.close()
  await server.close()
}
