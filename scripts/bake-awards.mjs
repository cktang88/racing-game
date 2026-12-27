// Die-cast winged wheel trophies, photographed once for the finish and
// championship screens. No meshes, extra lights or renderer on the live page.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import assert from 'node:assert/strict'

const files = sirv('.', { dev: true }),
  assets = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<!doctype html><link rel=icon href="data:,"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'
    )
  }
  files(req, res, () => assets(req, res))
})
await new Promise(ready => server.listen(0, '127.0.0.1', ready))
const output = process.env.DEST || 'public/awards'
await mkdir(output, { recursive: true })
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  const photos = await page.evaluate(async () => {
    const T = await import('three')
    const { readProbe } = await import('/client/probe.js')
    const scene = new T.Scene()
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(896, 768)
    renderer.toneMapping = T.AgXToneMapping
    renderer.toneMappingExposure = 1.17
    scene.environment = await readProbe('garage')
    scene.environmentIntensity = 3.2
    const finish = (color, roughness = 0.24, metalness = 0.94) =>
      new T.MeshStandardMaterial({ color, metalness, roughness })
    const body = finish(0xffb740)
    const rim = finish(0xffdf89, 0.143)
    const black = finish(0x121922, 0.32, 0.5)
    const enamel = finish(0x1b2638, 0.22, 0.27)
    const steel = finish(0xfff6e0, 0.16)
    const red = finish(0xfd3013, 0.22, 0.33)
    function metal(shape, material, x, y, z) {
      const m = new T.Mesh(shape, material)
      m.position.set(x, y, z)
      scene.add(m)
      return m
    }
    function cylinder(r, h, y, m, b = r) {
      metal(new T.CylinderGeometry(r, b, h, 96), m, 0, y, 0)
    }
    cylinder(0.612, 0.09, -1.005, black)
    cylinder(0.593, 0.035, -0.954, rim)
    cylinder(0.499, 0.21, -0.832, enamel, 0.596)
    cylinder(0.514, 0.038, -0.728, rim)
    cylinder(0.494, 0.054, -0.683, body, 0.52)
    cylinder(0.363, 0.04, -0.636, black, 0.43)
    cylinder(0.222, 0.12, -0.57, body, 0.354)
    cylinder(0.248, 0.032, -0.501, rim)
    cylinder(0.188, 0.371, -0.346, body, 0.221)
    const bevel = (path, m, d, x, y, z, b = 0.029) => {
      const g = new T.ExtrudeGeometry(path, {
        depth: d,
        bevelSegments: 5,
        bevelSize: b,
        bevelThickness: b,
        curveSegments: 32
      })
      return metal(g, m, x, y, z)
    }
    // Three down-swept blades on either side of the hub. Their front
    // facets catch the long white softbox as the wings curl backwards.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const s = new T.Shape()
        const w = 1.285 - i * 0.166
        s.moveTo(0.17, 0.068)
        s.bezierCurveTo(0.698, 0.14, w - 0.21, 0.43, w, 0.518)
        s.bezierCurveTo(w - 0.026, 0.255, 0.86, 0.077, 0.313, -0.154)
        s.lineTo(0.17, 0.068)
        const wing = bevel(s, body, 0.097, 0, 0.42 - 0.218 * i, -0.224, 0.024)
        wing.scale.x = side
        wing.rotation.y = side * 0.241
        const edge = new T.Shape()
        edge.moveTo(0.37, 0.13)
        edge.quadraticCurveTo(0.862, 0.29, w - 0.05, 0.472)
        edge.quadraticCurveTo(w - 0.298, 0.166, 0.372, 0.002)
        const line = bevel(edge, rim, 0.026, 0, 0.42 - 0.218 * i, -0.133, 0.009)
        line.scale.x = side
        line.rotation.y = side * 0.241
      }
    }
    const wheel = (r, d, z, m) => {
      const mesh = metal(new T.CylinderGeometry(r, r, d, 96), m, 0, 0.152, z)
      mesh.rotation.x = Math.PI / 2
    }
    const ring = (r, t, z, m) => metal(new T.TorusGeometry(r, t, 24, 96), m, 0, 0.152, z)
    wheel(0.531, 0.48, -0.03, black)
    ring(0.493, 0.077, -0.22, body)
    ring(0.49, 0.075, 0.193, body)
    ring(0.494, 0.023, 0.263, rim)
    ring(0.408, 0.023, 0.238, steel)
    wheel(0.39, 0.18, 0.126, enamel)
    ring(0.36, 0.012, 0.22, black)
    // Polished forward-swept spokes and a centre lock.
    for (let i = 0; i < 7; i++) {
      const spoke = new T.Shape()
      spoke.moveTo(0.06, -0.038)
      spoke.quadraticCurveTo(0.172, -0.02, 0.418, -0.098)
      spoke.lineTo(0.422, 0.035)
      spoke.quadraticCurveTo(0.19, 0.102, 0.062, 0.031)
      bevel(spoke, body, 0.056, 0, 0.152, 0.214, 0.012).rotation.z = (2 * Math.PI * i) / 7
    }
    wheel(0.158, 0.084, 0.253, black)
    ring(0.144, 0.016, 0.293, rim)
    const cap = metal(new T.CylinderGeometry(0.102, 0.123, 0.046, 6), steel, 0, 0.152, 0.303)
    cap.rotation.x = Math.PI / 2
    wheel(0.057, 0.035, 0.321, red)
    const crest = new T.Shape()
    crest.moveTo(-0.206, 0.08)
    crest.lineTo(0.206, 0.08)
    crest.lineTo(0.174, -0.08)
    crest.lineTo(-0.245, -0.08)
    bevel(crest, body, 0.027, 0, -0.829, 0.558, 0.012).rotation.x = -0.21
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++)
        if ((i + j) % 2 === 0)
          metal(
            new T.BoxGeometry(0.056, 0.052, 0.014),
            black,
            (i - 2.5) * 0.056 + 0.012,
            -0.829 + (j - 0.5) * 0.052,
            0.611 - 0.012 * j
          )
    scene.add(new T.HemisphereLight(0xf3f9ff, 0xffbc8c, 1.35))
    for (const [x, y, z, color, power] of [
      [-2, 5, 6, 0xffeadb, 3.74],
      [6, 3, -2, 0xc8edff, 5.7],
      [4, -1, 2, 0xfff3d2, 1.68],
      [-8, 1, 0.2, 0x9dffff, 3.8]
    ]) {
      const lamp = new T.DirectionalLight(color, power)
      lamp.position.set(x, y, z)
      scene.add(lamp)
    }
    const camera = new T.PerspectiveCamera(23.5, 7 / 6, 0.1, 50)
    camera.position.set(1.95, 1.2, 5.98)
    camera.lookAt(0, -0.078, 0)
    const canvas = document.createElement('canvas')
    canvas.width = 280
    canvas.height = 240
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const out = []
    for (const [alloy, edge] of [
      [0xffb128, 0xffdf86],
      [0xc8e5ff, 0xeef7ff],
      [0xe16d35, 0xffab71]
    ]) {
      body.color.setHex(alloy)
      rim.color.setHex(edge)
      renderer.render(scene, camera)
      ctx.clearRect(0, 0, 280, 240)
      ctx.drawImage(renderer.domElement, 0, 0, 280, 240)
      const data = ctx.getImageData(0, 0, 280, 240).data
      for (let i = 0; i < 280 * 240; i++)
        if (data[4 * i + 3] > 64 && (i < 280 || i >= 239 * 280 || i % 280 === 0 || i % 280 === 279))
          throw new Error('Trophy clipped')
      out.push(canvas.toDataURL('image/webp', 0.965).split(',')[1])
    }
    return out
  })
  assert.deepEqual(errors, [])
  for (const [i, picture] of photos.entries())
    await writeFile(output + '/' + (i + 1) + '.webp', Buffer.from(picture, 'base64'))
} finally {
  await browser?.close()
  server.close()
}
