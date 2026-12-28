// The brine distributor crosses the low deck of Eagle Ridge. Each bent
// leans out from a single row of piers beyond the outer rail. Nothing
// spans across to the raised road, even as the two routes draw together.
const ash = 0x242633,
  iron = 0x793f32,
  oxide = 0xad4c30,
  steel = 0x526378,
  paint = 0x99c1bd,
  safety = 0xffaf38
const { min, max, sin, cos, PI } = Math

export function outlet(mesh, a, b, radius, color, cap = false, n = 10) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2]
  const length = Math.hypot(dx, dz)
  let last
  for (const [p, u] of [
    [a, 0],
    [b, length / 5]
  ]) {
    const row = []
    for (let i = 0; i < n; i++) {
      const theta = (2 * PI * i) / n,
        c = radius * cos(theta)
      row.push(
        mesh.vertex(
          [p[0] + (c * dz) / length, p[1] + radius * sin(theta), p[2] - (c * dx) / length],
          color,
          0.75 + 0.25 * sin(theta),
          u,
          i / n
        )
      )
    }
    if (cap) {
      const hub = mesh.vertex(p, color, 0.75, 0.5, 0.5)
      for (let i = 0; i < n; i++) mesh.triangle(hub, row[(i + 1) % n], row[i])
    }
    row.push(mesh.repeat(row[0], u, 1))
    if (last) mesh.join(row, last)
    last = row
  }
}

export function gallery({ track, frame, batch, ground }, beam, plate) {
  const steelwork = batch('hardware', 215, -10, true)
  const roof = batch('siding', 215, -10, true)
  const trim = batch('hardware', 215, -10, false, 277)
  const paintwork = batch('print', 215, -10)
  const lights = batch('bulbs', 215, -10)
  const n = 13
  let previous
  for (let i = 0; i <= n; i++) {
    const s = 1079 + (100 * i) / n
    const anchor = track.sample(s)
    const at = frame(anchor)
    const base = at(11.45, 0)
    const foot = min(-5, ground(base[0], base[2]) - base[1] - 0.65)
    const end = max(-5.7, 2.4 - track.edge(s, -1))
    const main = (a, b, w, h, color) => beam(steelwork, at(...a), at(...b), w, h, color)
    const bar = (a, b, w, h, color) => beam(trim, at(...a), at(...b), w, h, color)
    // A flanged post and a long tapered truss carry the roof. The lower
    // chord is pitched up towards the open end. The gallery is above the
    // tallest combined chase-camera and jump envelope.
    main([11.45, foot], [11.45, 0.3], 1.41, 1.66, 0x958a7c)
    main([11.45, 0.15], [11.45, 13.45], 0.63, 0.74, oxide)
    main([9.6, -1.14], [11.5, -1.14], 1.21, 0.94, ash)
    main([10.92, 8.7], [7.75, 11.63], 0.58, 0.55, iron)
    main([11.68, 11.53], [end, 12.54], 0.67, 0.52, i % 3 ? oxide : iron)
    main([11.68, 13.52], [end, 13.39], 0.42, 0.39, ash)
    for (const side of [-1, 1]) {
      const x = 11.45 + side * 0.384
      bar([x, 0.35], [x, 11.7], 0.94, 0.085, iron)
      bar([11.45, 0.4, side * 0.4], [11.45, 2.05, side * 0.4], 1.07, 0.34, ash)
      bar([11.45, 2.2, side * 0.4], [11.45, 2.47, side * 0.4], 1.07, 0.38, safety)
    }
    const point = j => end + (j * (11.3 - end)) / 8
    const height = j => 12.58 - 0.13 * j
    for (let j = 0; j < 8; j++) {
      bar(
        [point(j), j % 2 ? 13.39 : height(j)],
        [point(j + 1), j % 2 ? height(j + 1) : 13.39],
        0.17,
        0.21,
        paint
      )
    }
    for (const x of [end + 0.48, 7.8]) {
      if (i === n || i === n - 1) continue
      bar([x, 11.04], [x, 12.8], 0.12, 0.12, ash)
      bar([x - 0.87, 11.04], [x + 0.87, 11.04], 0.66, 0.31, steel)
      beam(lights, at(x - 0.72, 10.94, -0.32), at(x + 0.72, 10.94, -0.32), 0.17, 0.12, 0xffcf78)
    }
    if (i === 0 || i === n) {
      // Shut both supply pipes at the pier and finish them with a
      // flanged inspection cover. The covers sit beyond the outer rail.
      const direction = i === 0 ? -1 : 1
      for (const [y, r] of [
        [2.55, 0.41],
        [1.94, 0.15]
      ]) {
        outlet(trim, at(10.64, y, -0.32), at(10.64, y, 0.32), r + 0.072, ash, true)
        outlet(trim, at(10.64, y, direction * 0.29), at(10.64, y, direction * 0.39), r + 0.043, steel, true)
        outlet(trim, at(10.64, y, direction * 0.38), at(10.64, y, direction * 0.46), r * 0.51, oxide, true)
      }
      // The header is visible from both roads. Copper and off-white echo
      // the minerals company paint at the mine without repeating its logo.
      const center = (11.2 + end) / 2
      bar([end - 0.13, 12.92], [11.94, 12.92], 1.04, 1.78, iron)
      plate(paintwork, at, 2, center, 12.93, -0.54, 7.48, 1.78)
      for (const x of [end + 0.35, 10.95]) plate(paintwork, at, 3, x, 12.95, -0.54, 1.13, 0.43)
    }
    if (previous) {
      const a = previous.at
      const rail = (x, y, w, h, color, caster = false) =>
        beam(caster ? steelwork : trim, a(x, y), at(x, y), w, h, color)
      // Outer louvers screen the low sun. Full gaps between the shutters
      // let drivers see the adjacent cliffs and the next supporting bent.
      rail(11.38, 3.51, 0.47, 0.36, ash, true)
      rail(11.38, 9.7, 0.61, 0.44, ash, true)
      rail(11.38, 13.47, 0.68, 0.53, steel, true)
      for (const y of [3.95, 5.05, 6.15, 7.25, 8.35]) {
        if (i % 4 === 0 && y < 7) continue
        const u = (i * 0.243 + y) % 1
        roof.face(
          [a(11.38, y), at(11.38, y), at(11.11, y + 0.86), a(11.11, y + 0.86)],
          i % 3 ? paint : iron,
          [0.72, 0.72, 1, 1],
          [u, 0, u + 1.82, 0, u + 1.82, 0.32, u, 0.32]
        )
      }
      for (const x of [1.55, 6.75]) rail(x, 13.42, 0.25, 0.35, steel)
      if (i % 4 === 0) {
        beam(trim, a(10.97, 3.54), at(10.97, 9.72), 0.17, 0.23, steel)
        beam(trim, a(10.91, 9.72), at(10.91, 3.54), 0.15, 0.18, oxide)
      }
      beam(steelwork, a(previous.end, 13.42), at(end, 13.42), 0.39, 0.73, oxide)
      beam(trim, a(previous.end, 13.81), at(end, 13.81), 0.51, 0.12, safety)
      for (let j = 0; j < 3; j++) {
        if (i % 4 === 0 && j !== 2) continue
        const from = [previous.end, 1.62, 6.82, 11.41],
          to = [end, 1.62, 6.82, 11.41]
        const v = 1.73 * i
        roof.face(
          [a(from[j], 13.66), a(from[j + 1], 13.66), at(to[j + 1], 13.66), at(to[j], 13.66)],
          0xa8a6a3,
          [0.61, 0.72, 0.66, 0.76],
          [0, v, 1.2, v, 1.2, v + 1.73, 0, v + 1.73]
        )
      }
      for (const [y, r, tone] of [
        [2.55, 0.41, oxide],
        [1.94, 0.15, safety]
      ]) {
        outlet(trim, a(10.64, y), at(10.64, y), r, tone)
        if (i < n) outlet(trim, at(10.64, y, -0.29), at(10.64, y, 0.29), r + 0.074, ash, true)
      }
    }
    previous = { at, end }
  }
}
