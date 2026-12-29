// A tilt is the central timber that separates the two mounted lanes.
// A Three.js Y rotation puts the road on the +X side of the enclosure.
// +Z points towards approaching drivers. Both lanes use a level surface.
export const tiltStation = 2964
export const tiltSide = -1
export function tiltFrame(track) {
  const { x, y, z } = track.sample(tiltStation, 17.5 * tiltSide)
  return { x, y: y + 0.73, z, yaw: 1.42 }
}
