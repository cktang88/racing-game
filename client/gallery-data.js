// Bake scripts/bake-gallery.mjs stores only the two endpoints of each
// motion. The two skeletons are shared by all eight clothed actors.
export const galleryVersion = 0x4751
export const motions = ['watch', 'wave', 'talk', 'listen', 'lean', 'clap', 'phone', 'flag', 'shade']
export const stride = 10
export const matrixSize = 12

// The first skin matrices after the head and prop are also the pins for
// the outer cloth. Validate this order at bake time, before discarding names.
export const torsoBones = ['Pelvis', 'Spine', 'Spine1', 'Spine2']

// Hand UV islands run along the two outside edges of each Meridian
// albedo. The same mask selects the baked linen and its runtime tint.
export function handUV(female, u, v) {
  const edge = Math.min(u, 1 - u)
  return female ? edge < 70 / 384 && v < 104 / 384 : edge < 92 / 384 && v >= 321 / 384
}

export function readGallery(bytes) {
  const words = new Int16Array(bytes)
  let at = 0
  const take = n => {
    if (n <= 0 || at + n > words.length) throw Error('Incomplete spectator mesh')
    const out = words.subarray(at, at + n)
    at += n
    return out
  }
  if (words[at++] !== galleryVersion) throw Error('Unrecognised spectator file')
  const bones = words[at++]
  const rigs = [0, 1].map(() => {
    const poses = {}
    for (const role of motions) {
      poses[role] = [0, 1].map(() => {
        const matrices = take((bones + 2) * matrixSize)
        return Float32Array.from(matrices, v => v / 8192)
      })
    }
    return poses
  })
  const actors = []
  for (let i = 0; i < 8; i++) {
    const [count, full, middle, low, small] = take(5)
    const vertices = take(count * stride)
    const close = take(full),
      rear = take(middle),
      far = take(low),
      head = take(small)
    actors.push({ slot: i, vertices, close, rear, far, head, rig: rigs[i < 5 ? 0 : 1] })
  }
  if (at !== words.length) throw Error('Unexpected spectator file length')
  return actors
}

// Blend the two clip samples ONCE during the build. The renderer only
// interpolates their per-vertex offsets. Keep one planted stance below
// the knee even if the source clip transferred weight between frames.
export function poseBody(actor, role, front, dressed = false) {
  const { vertices, close, rear, rig } = actor
  const count = front ? vertices.length / stride : Math.max(...rear) + 1
  const endpoints = rig[role].map(matrices => {
    const xyz = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const j = i * stride
      let y = vertices[j + 1] * 0.0001,
        x = vertices[j] * 0.0001,
        z = vertices[j + 2] * 0.0001
      if (dressed) {
        // Take in the modern jacket under the tunic, tapering to the
        // original armholes, neck and thighs. Keep the sleeves untouched.
        const t = Math.max(0, Math.min(1, (0.232 - Math.abs(x)) * 19, (1.537 - y) * 14, (y - 0.64) * 7))
        x *= 1 - 0.14 * t
        z *= 1 - 0.29 * t
        // Conceal the lapels behind the neckline, keeping the hood.
        const collar = actor.slot >= 5 ? 1.318 : 1.404
        if (actor.slot !== 4 && y > collar && Math.abs(x) < 0.195) {
          const tuck = Math.min(1, (0.195 - Math.abs(x)) * 21)
          y -= (y - collar) * 0.66 * tuck
          z *= 1 - 0.33 * tuck
        }
      }
      let total = 0
      for (let k = j + 6; k < j + 10; k++) {
        const influence = vertices[k]
        if (!influence) continue
        const weight = influence & 255
        const at = ((influence >> 8) + 2) * matrixSize
        total += weight
        for (let axis = 0; axis < 3; axis++) {
          const n = at + 4 * axis
          xyz[i * 3 + axis] +=
            weight * (x * matrices[n] + y * matrices[n + 1] + z * matrices[n + 2] + matrices[n + 3])
        }
      }
      for (let axis = 0; axis < 3; axis++) xyz[3 * i + axis] /= total
    }
    return xyz
  })
  const [a, b] = endpoints
  let floor = Infinity
  for (let i = 0; i < count; i++) {
    floor = Math.min(floor, a[3 * i + 1])
    const planted = Math.max(0, Math.min(1, (0.96 - a[3 * i + 1]) / 0.48))
    for (let j = i * 3; j < i * 3 + 3; j++) b[j] += (a[j] - b[j]) * planted
  }
  return { a, b, floor, indices: front ? close : rear }
}
