import { eruptionIndices, pressure } from './caldera-fissure.js'

const { max, min, sqrt } = Math
const clamp = x => min(1, max(0, x))

// A broad emitter above each of the two active lake sections. The
// fractional exposure is static, so bake it once while building tiles.
// Modulating the original linear vertex tints keeps the grain and every
// dark joint. There is no extra light in the shader on other circuits.
function exposure(position, normal, i, x, y, z) {
  const a = x - position[i], b = y - position[i + 1], c = z - position[i + 2]
  const d2 = a * a + b * b + c * c
  if (d2 >= 86 ** 2) return 0
  const cosine = (a * normal[i] + b * normal[i + 1] + c * normal[i + 2]) / sqrt(d2 + 1)
  return max(0, 0.14 + cosine) * (1 - d2 / (86 ** 2)) ** 2
}

function radiance(age) {
  const area = clamp((age - 0.29) * 0.61) * clamp((6.4 - age) * 0.58)
  return area * (0.51 + 0.37 * pressure(age - 0.76) + 0.17 * pressure(age - 1.73))
}

export function* rimLightSteps(group) {
  const [first, second] = eruptionIndices
  const pieces = []
  for (const mesh of group.children) {
    const g = mesh.geometry
    if (!g?.attributes.color || !g.attributes.normal) continue
    const road = !!g.attributes.wearUV
    if (!road && mesh.name !== 'Caldera · basalt' && mesh.name !== 'Caldera · hardware') continue
    const box = g.boundingBox
    if (box && (box.max.x < -270 || box.min.x > -49 || box.min.z > 305 || box.max.z < 72)) continue
    const { position, normal, color } = g.attributes
    const data = []
    for (let i = 0; i < position.array.length; i += 3) {
      if (i % 12288 === 0) yield
      const a = exposure(position.array, normal.array, i, -181, 53, 161)
      const b = exposure(position.array, normal.array, i, -137, 49, 215)
      if (a + b < 0.004) continue
      const k = road ? 5.9 : 3.8
      data.push(i, color.array[i], color.array[i + 1], a * k, b * k)
    }
    if (data.length) {
      const range = { start: data[0], count: data.at(-5) + 3 - data[0] }
      pieces.push({ color, data: Float32Array.from(data), range })
    }
  }
  let west = 0, east = 0
  return ages => {
    const a = ages ? radiance(ages[first]) : 0
    const b = ages ? radiance(ages[second]) : 0
    if (a === west && b === east) return
    west = a
    east = b
    for (const { color, data, range } of pieces) {
      for (let j = 0; j < data.length; j += 5) {
        const i = data[j], intensity = a * data[j + 3] + b * data[j + 4]
        color.array[i] = data[j + 1] * (1 + intensity)
        color.array[i + 1] = data[j + 2] * (1 + 0.23 * intensity)
      }
      color.clearUpdateRanges()
      color.updateRanges.push(range)
      color.needsUpdate = true
    }
  }
}
