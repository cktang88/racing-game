import { inWorker } from './paint-source.js'
import * as T from 'three'
import { headMesh, faceUV } from './faces.js'
import { courseTextures } from './textures.js'

// The same eight heads and bind pivots used on Meridian's gallery rigs.
// The guard in slot 1 wears the bowl over his hair. Omit the separate
// wispy hair islands under the metal, preserving the face and eyebrows.
function portrait(slot, small) {
  const model = headMesh(slot, small)
  const geometry = new T.BufferGeometry()
  const indices = slot === 1 ? model.indices.subarray(0, model.skin) : model.indices
  // The source meshes include different lengths of neck. Tuck the cut
  // edges into the collar without changing the jaw or the shared rig.
  const positions = model.positions.slice()
  const uv = new Float32Array(model.uv.length)
  const tone = new Float32Array(model.positions.length)
  for (let i = 0; i < uv.length / 2; i++) {
    uv.set(faceUV(slot, model.uv[2 * i], model.uv[2 * i + 1]), 2 * i)
    const h = model.positions[3 * i + 1]
    const jaw = T.MathUtils.smoothstep(positions[3 * i + 2], 0, 0.078)
    const tuck = 0.51 + 0.49 * T.MathUtils.smoothstep(h, -0.069, -0.007 - 0.04 * jaw)
    positions[3 * i] *= tuck
    positions[3 * i + 2] *= tuck
    const shade = 0.56 + 0.44 * T.MathUtils.smoothstep(h, -0.067, 0.032)
    tone.fill(shade, 3 * i, 3 * i + 3)
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(model.normals, 3))
  geometry.setAttribute('color', new T.BufferAttribute(tone, 3))
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return geometry
}

export function* portraitSteps(group, pool, software) {
  const map = !inWorker && typeof Image === 'undefined' ? null : courseTextures(group).load('/faces.webp')
  if (map) {
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
  }
  const face = new T.MeshStandardMaterial({
    map,
    roughness: 0.84,
    alphaTest: 0.22,
    vertexColors: true,
    side: T.DoubleSide
  })
  const cast = []
  for (let slot = 0; slot < 8; slot++) {
    const batch = small => pool('portrait ' + slot + (small ? ' far' : ''), portrait(slot, small), 16, face)
    const far = batch(true)
    cast.push({ far, near: software ? far : batch(false) })
    yield
  }
  return (slot, small) => (small ? cast[slot].far : cast[slot].near)
}
