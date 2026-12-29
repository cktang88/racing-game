const steel = 0x8d9eac,
  oxide = 0xf2431a,
  charcoal = 0x293442,
  rubber = 0x141920,
  hot = 0xff6933
const PI = Math.PI,
  greyWall = 0x223445

// A low two-bay mechanic's station. The pegboard, sockets and cabinet
// catches share the same opaque mesh as the other small fittings.
export function* benches(kit, art) {
  const { box, tube, beam, arc, sign, alloy, luminous } = kit
  for (const side of [-1, 1]) {
    yield
    const center = side * 5.6
    box(center, 0.11, -8.12, 4.56, 0.16, 1.22, rubber)
    box(center, 1.11, -8.12, 4.75, 0.096, 1.33, 0xc3c5ba, alloy)
    box(center, 1.95, -8.69, 4.56, 1.68, 0.07, 0x273744)
    box(center, 2.8, -8.45, 4.7, 0.1, 0.75, charcoal)
    box(center, 2.72, -8.41, 4.26, 0.058, 0.15, 0xc2eaff, luminous)
    for (let j = -1; j <= 1; j++) {
      const x = center + j * 1.51,
        z = -7.554
      box(x, 0.62, z - 0.512, 1.475, 0.9, 1.05, 0x0b1220)
      for (let d = 0; d < 5; d++) {
        const y = 0.283 + 0.171 * d
        box(x, y, z + 0.04, 1.406, 0.153, 0.065, side < 0 ? 0xca3221 : charcoal)
        box(x, y + 0.045, z + 0.087, 1.408, 0.038, 0.04, steel, alloy)
        box(x - 0.551, y - 0.022, z + 0.077, 0.184, 0.045, 0.018, 0xbfc4ba)
      }
      box(x, 3.172, -8.45, 1.475, 0.68, 0.65, side === 1 ? oxide : 0x2b3643)
      box(x, 2.963, -8.1, 1, 0.027, 0.069, steel, alloy)
    }
    for (let i = 0; i < 9; i++) {
      const x = center - 1.96 + i * 0.174,
        y = 2.49
      const r = 0.052 - i * 0.0024
      const h = 0.65 - i * 0.046
      arc(x, y, -8.61, r, 0.013, steel, alloy, 0, 0, 14)
      box(x, y - r - h * 0.5, -8.61, 0.046, h, 0.038, steel, alloy)
      box(x, y - r - h, -8.61, 0.103, 0.11, 0.05, steel, alloy)
      box(x, y, -8.62, 0.028, 0.034, 0.145, oxide)
      const z = -7.78,
        oil = center + 1.51 + (i % 3) * 0.168
      if (i < 3) {
        tube(oil, 1.32, z, 0.127, 0.326, 0.127, [0x485462, oxide, 0x1c488d][i])
        tube(oil, 1.476, z, 0.123, 0.041, 0.123, steel, alloy)
        tube(oil, 1.373, z, 0.131, 0.123, 0.131, 0xe1dec9)
        tube(oil, 1.512, z, 0.052, 0.044, 0.052, rubber)
      }
    }
    // Bench vice and its sliding T-bar.
    box(center - 1.2, 1.225, -7.79, 0.46, 0.13, 0.49, oxide)
    tube(center - 1.2, 1.321, -7.79, 0.31, 0.12, 0.31, steel, alloy)
    for (const d of [-1, 1]) {
      box(center - 1.2, 1.416, -7.79 + d * 0.147, 0.35, 0.17, 0.148, oxide)
      box(center - 1.2, 1.522, -7.79 + d * 0.147, 0.382, 0.051, 0.148, steel, alloy)
    }
    beam([center - 1.2, 1.372, -7.59], [center - 1.2, 1.372, -7.411], 0.051, steel, alloy, 0.051, true)
    beam([center - 1.26, 1.45, -7.427], [center - 1.07, 1.183, -7.427], 0.021, steel, alloy, 0.021, true)
    box(center + 0.49, 1.379, -8.036, 0.14, 0.426, 0.143, rubber)
    box(center + 0.49, 1.955, -8.036, 1.394, 0.867, 0.08, rubber)
    sign(art.chart, center + 0.49, 1.955, -7.99, 1.304, 0.78)
    box(center + 0.49, 1.18, -7.73, 0.696, 0.033, 0.228, 0x1b2229)
  }
}

export function* equipment(kit, art) {
  const { box, tube, beam, arc, sign, alloy, luminous } = kit
  for (const side of [-1, 1]) {
    yield
    const x = side * 8.063,
      z = side < 0 ? -3.77 : 3.25
    // Breaker cabinet, supply conduit, coiled air line and regulator.
    if (side > 0) {
      box(x + 0.651, 1.744, z + 0.61, 0.929, 3.49, 3.65, greyWall, alloy)
      box(x + 0.297, 1.821, z + 1.72, 0.3, 0.746, 0.571, charcoal)
      box(x + 0.388, 0.351, z + 0.42, 0.761, 0.703, 3.033, rubber)
    }
    box(x, 1.57, z, 0.49, 2.05, 1.39, charcoal)
    box(x, 2.64, z, 0.52, 0.085, 1.6, steel, alloy)
    for (let j = 0; j < 3; j++) {
      const h = 1.16 + j * 0.41
      box(x - side * 0.252, h, z, 0.048, 0.28, 1.18, 0x111720)
      for (let b = -3; b <= 3; b++) {
        box(x - side * 0.275, h, z + b * 0.15, 0.068, 0.21, 0.097, b === 2 ? hot : steel)
        box(x - side * 0.333, h + 0.03, z + b * 0.15, 0.081, 0.036, 0.082, rubber)
      }
    }
    for (const d of [-1, 1]) {
      tube(x, 3.92, z + d * 0.4, 0.085, 2.5, 0.085, steel, alloy)
      tube(x, 3.32, z + d * 0.4, 0.102, 0.061, 0.102, charcoal, alloy)
    }
    box(x, 1.8, z + 1.72, 0.37, 0.53, 0.31, oxide)
    tube(x - side * 0.237, 1.932, z + 1.72, 0.241, 0.295, 0.241, steel, alloy, 0, 0, PI * 0.5)
    for (let i = 0; i < 5; i++)
      arc(
        x - side * (0.137 + i * 0.046),
        1.417,
        z + 1.72,
        0.496 + 0.033 * i,
        0.022,
        i === 0 ? rubber : hot,
        alloy,
        0,
        PI * 0.5
      )
    beam(
      [x - side * 0.363, 1.39, z + 2.36],
      [x - side * 0.43, 0.41, z + 2.29],
      0.046,
      hot,
      alloy,
      0.046,
      true
    )
    // Mobile rack with turned stacks of tyres and sidewall hoops.
    const u = side * 8.26,
      a = side < 0 ? 2.52 : -4.82
    for (let i = 0; i < 3; i++) {
      yield
      const height = 0.19 + i * 0.98
      for (const t of [-1, 1]) {
        box(u + t * 0.298, height, a, 0.105, 0.102, 3.4, 0x687786, alloy)
        if (i === 0) {
          for (const d of [-1, 1]) {
            box(u + t * 0.298, 1.338, a + d * 1.66, 0.093, 2.68, 0.102, steel, alloy)
            tube(u + t * 0.298, 0.07, a + d * 1.66, 0.192, 0.102, 0.192, rubber)
          }
        }
      }
      if (i < 2)
        for (let j = 0; j < 8; j++) {
          const wheel = a + 1.348 - 0.384 * j
          const y = height + 0.374
          tube(u, y, wheel, 0.824, 0.318, 0.824, rubber, kit.plain, PI * 0.5)
          for (const f of [-1, 1]) {
            arc(u, y, wheel + 0.136 * f, 0.363, 0.047, 0x1f242e, kit.plain, 0, 0, 20)
            tube(u, y, wheel + 0.184 * f, 0.507, 0.012, 0.507, 0x07090c, kit.plain, PI * 0.5)
            arc(u, y, wheel + 0.182 * f, 0.265, 0.014, 0x393637, kit.plain, 0, 0, 18)
          }
          // Tyre inspection markings and removable ID tape.
          tube(
            u,
            y,
            wheel - 0.024,
            0.827,
            0.036,
            0.827,
            j % 3 === 0 ? 0x556067 : 0x31323a,
            kit.plain,
            PI * 0.5
          )
          if (j % 3 !== 1)
            box(u - side * 0.411, y + 0.021, wheel, 0.009, 0.104, 0.152, i ? 0xb5ccdb : 0xd2954b)
        }
    }
    box(u - side * 0.49, 2.395, a, 0.11, 0.64, 1.386, charcoal)
    sign(art.plate, u - side * 0.553, 2.395, a, 1.2, 0.6, 0, -side * PI * 0.5)
    // Kitting trolley, casters and stacked flight cases.
    const cx = side * 6.45,
      cz = side < 0 ? 5.83 : -4.97
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        tube(cx + s * 0.562, 0.118, cz + t * 0.352, 0.225, 0.076, 0.225, rubber, kit.plain, 0, 0, PI * 0.5)
        box(cx + s * 0.561, 0.182, cz + t * 0.352, 0.101, 0.132, 0.061, steel, alloy)
      }
    for (const [i, w, h, y] of [
      [0, 1.376, 0.593, 0.523],
      [1, 1.328, 0.415, 1.031],
      [2, 1.307, 0.289, 1.41]
    ]) {
      const d = 0.885
      box(cx, y, cz, w, h, d, i === 1 ? oxide : 0x26303b)
      for (const s of [-1, 1]) {
        box(cx, y + h * s * 0.477, cz, w + 0.021, 0.037, d + 0.017, steel, alloy)
        for (const t of [-1, 1]) {
          box(cx + s * w * 0.491, y, cz + t * d * 0.497, 0.046, h, 0.049, steel, alloy)
          box(cx + s * w * 0.341, y + 0.03, cz + t * d * 0.517, 0.095, 0.16, 0.037, steel, alloy)
          box(cx + s * w * 0.341, y + 0.027, cz + t * d * 0.54, 0.053, 0.117, 0.031, 0x374453)
        }
        box(cx, y, cz + s * d * 0.506, 0.277, 0.12, 0.042, rubber)
        box(cx, y + 0.014, cz + s * d * 0.54, 0.246, 0.037, 0.04, steel, alloy)
      }
    }
    // Rubber-footed cylinder rack and a pair of safety rails.
    box(side * 7.52, 0.026, side * 6.25, 0.625, 0.052, 1.154, rubber)
    box(side * 7.77, 0.745, side * 6.25, 0.112, 1.49, 1.117, charcoal)
    for (const h of [0.43, 1.09]) {
      box(side * 7.285, h, side * 6.25, 0.027, 0.041, 1.107, steel, alloy)
      for (const s of [-1, 1])
        box(side * 7.523, h, side * 6.25 + s * 0.537, 0.495, 0.041, 0.027, steel, alloy)
    }
    for (const j of [-1, 1]) {
      const cx = side * 7.52,
        cz = side * 6.25 + j * 0.275
      tube(cx, 0.856, cz, 0.422, 1.67, 0.422, 0x4e6278, alloy)
      tube(cx, 1.47, cz, 0.431, 0.216, 0.431, j === 1 ? 0xf69d24 : 0xb3c9c4)
      tube(cx, 1.72, cz, 0.248, 0.154, 0.248, charcoal)
      tube(cx, 1.832, cz, 0.071, 0.133, 0.071, 0xb18c4d, alloy)
      arc(cx, 1.93, cz, 0.116, 0.024, oxide, kit.plain, PI * 0.5, 0, 16)
      tube(cx - side * 0.152, 1.81, cz, 0.178, 0.169, 0.178, steel, alloy, 0, 0, PI * 0.5)
      tube(cx - side * 0.239, 1.81, cz, 0.147, 0.01, 0.147, 0xcbdcea, luminous, 0, 0, PI * 0.5)
    }
  }
}
