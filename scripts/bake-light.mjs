// Generate the WebGL image-based lighting once per panorama, using the
// exact GGX integrator and face/mip sizes in the installed Three.js.
// Requires ImageMagick 7 with WebP support for the final lossless encode.
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'

// The canvas WebP encoder can be lossy even at its highest quality.
// Keep every byte, including RGB under transparent atlas padding.
function losslessProbe(png) {
  const convert = (input, ...args) =>
    execFileSync(process.env.MAGICK || 'magick', ['-', ...args], { input, maxBuffer: 4e6 })
  const webp = convert(
    png,
    '-strip',
    '-define',
    'webp:lossless=true',
    '-quality',
    '100',
    '-define',
    'webp:method=6',
    '-define',
    'webp:exact=true',
    'webp:-'
  )
  const rgba = image => convert(image, '-depth', '8', 'rgba:-')
  if (!rgba(webp).equals(rgba(png))) throw new Error('Lighting atlas changed during compression')
  return webp
}

const files = sirv('.', { dev: true }),
  assets = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<!doctype html><link rel=icon href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'
    )
  }
  files(req, res, () => assets(req, res))
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage()
  page.on('console', msg => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await mkdir('public/light', { recursive: true })
  const selected = process.argv.slice(2)
  for (const id of selected.length ? selected : ['lido', 'nami', 'caldera', 'garage']) {
    const uri = await page.evaluate(async id => {
      const T = await import('/node_modules/three/build/three.module.js')
      const renderer = new T.WebGLRenderer()
      const gl = renderer.getContext()
      const pmrem = new T.PMREMGenerator(renderer)
      let env, map
      if (id === 'garage') {
        const { workshop, bayLights, studioLighting } = await import('/client/showroom.js')
        const scene = new T.Scene()
        const room = new T.Group(),
          sun = new T.DirectionalLight(),
          sky = new T.HemisphereLight()
        scene.add(room, sun, sun.target, sky)
        studioLighting(sky, sun)
        bayLights(room)
        await new Promise(resolve => workshop(room, resolve))
        env = pmrem.fromScene(scene, 0, 0.1, 110, { position: new T.Vector3(0, 1.02, 0), size: 256 })
      } else {
        map = await new T.TextureLoader().loadAsync(
          '/public/' + (id === 'lido' ? 'lido/sky-env' : 'light/' + id + '-sky') + '.webp'
        )
        map.mapping = T.EquirectangularReflectionMapping
        map.colorSpace = T.SRGBColorSpace
        env = pmrem.fromEquirectangular(map)
      }
      const atlas = document.createElement('canvas')
      const ctx = atlas.getContext('2d')
      atlas.width = env.width * 6
      atlas.height = env.height * 2
      let top = 0
      const encode = x => Math.round(255 * (x < 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055))
      for (const [lod, { width: size }] of env.texture.mipmaps.entries()) {
        const src = new Float32Array(size * size * 4)
        for (let face = 0; face < 6; face++) {
          renderer.setRenderTarget(env, face, lod)
          gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, src)
          if (gl.getError() !== gl.NO_ERROR || src.every(v => !v)) throw new Error('PMREM readback failed')
          const pixels = ctx.createImageData(size, size)
          // An uploaded cube is sampled with reflected X. Match a cube
          // render target by swapping the X faces and mirroring each row.
          for (let y = 0; y < size; y++)
            for (let x = 0; x < size; x++) {
              const i = 4 * (y * size + x)
              const j = 4 * (y * size + size - 1 - x)
              for (let c = 0; c < 3; c++)
                pixels.data[i + c] = encode(src[j + c] * (id === 'garage' ? 0.37 : 1))
              pixels.data[i + 3] = 255
            }
          ctx.putImageData(pixels, (face < 2 ? 1 - face : face) * size, top)
        }
        top += size
      }
      renderer.setRenderTarget(null)
      pmrem.dispose()
      map?.dispose()
      env.dispose()
      renderer.dispose()
      return atlas.toDataURL('image/png').split(',')[1]
    }, id)
    const data = losslessProbe(Buffer.from(uri, 'base64'))
    await writeFile('public/light/' + id + '.webp', data)
    console.log(id, data.length, 'bytes')
  }
} finally {
  await browser?.close()
  server.close()
}
