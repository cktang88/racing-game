import { finishBuild } from './build-steps.js'
import { BufferAttribute, Color } from 'three'

// Bake diffuse spill from the same luminaires that cast specular glints.
// The grid is discarded after loading. It contains no per-frame lights and
// never changes material count or shader type. Measured in world metres so
// banks, forks and the lower deck see different pools of light.
export function harbourLighting() {
  const cells = new Map()
  const cell = n => Math.floor(n / 16)
  const key = (x, z) => x * 65536 + z
  function add([x, y, z], color, width, gain, lamp = false) {
    const tint = new Color(color)
    const reach = lamp ? 15 : Math.min(17, 8 + width * 1.86)
    const falloff = 1 / (reach * reach)
    const strength = lamp ? 3.1 : Math.min(3.4, gain * 2.2)
    const record = { x, y, z, falloff, lamp, tint, strength }
    for (let i = cell(x - reach); i <= cell(x + reach); i++)
      for (let j = cell(z - reach); j <= cell(z + reach); j++) {
        const k = key(i, j)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(record)
      }
  }
  function* shade(mesh) {
    const m = mesh.material
    const road = m?.name === 'Wet asphalt'
    const rail =
      m?.name === 'Nami markings' ||
      m?.name === 'Nami barrier' ||
      m?.name === 'Nami kerb' ||
      m?.name === 'Nami guard rail'
    const trim = m?.name === 'Nami reflector'
    const steel =
      mesh.name === 'Nami · quay' || (mesh.name.endsWith(' steel') && mesh.name.startsWith('Nami · '))
    if (!road && !rail && !trim && !steel) return
    const g = mesh.geometry
    const { position, normal } = g.attributes
    const colors = g.attributes.color || new BufferAttribute(new Float32Array(position.count * 3).fill(1), 3)
    const strength = road ? 1 : trim ? 0.28 : steel ? 0.29 : 0.54
    const base = road ? 0.26 : steel ? 0.57 : 0.34
    for (let i = 0; i < position.count; i++) {
      if (i % 8192 === 0) yield
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      let r = base,
        green = base,
        b = base
      const lights = cells.get(key(cell(x), cell(z)))
      if (lights)
        for (const l of lights) {
          const u = l.x - x,
            v = l.z - z,
            h = l.y - y
          const q = (u * u + v * v) * l.falloff
          if (q >= 1 || (l.lamp && h < 0)) continue
          // Streetlights focus at deck height. Blade signs and shop windows
          // spill both upward and down, chiefly lighting nearby steelwork.
          const dy = l.lamp ? h - 10 : h
          const falloff = 1 - q - dy * dy * (l.lamp ? 0.012 : 0.007)
          if (falloff <= 0) continue
          let k = l.strength * strength * falloff * falloff
          if (steel) {
            const face = normal.getX(i) * u + normal.getY(i) * h + normal.getZ(i) * v
            k *= 0.24 + (0.76 * Math.max(0, face)) / Math.sqrt(u * u + h * h + v * v + 0.16)
          }
          r += l.tint.r * k * (l.lamp ? 1.7 : 2.1)
          green += l.tint.g * k * 1.21
          b += l.tint.b * k * 0.74
        }
      colors.setXYZ(i, colors.getX(i) * r, colors.getY(i) * green, colors.getZ(i) * b)
    }
    if (!g.attributes.color) g.setAttribute('color', colors)
    m.vertexColors = true
  }
  function* bakeSteps(group) {
    if (group.fog) {
      group.fog.color.setHex(0x2d3251)
      group.fog.density = 0.0056
    }
    for (const mesh of group.children) yield* shade(mesh)
    cells.clear()
  }
  return { add, bakeSteps, bake: group => finishBuild(bakeSteps(group)) }
}
