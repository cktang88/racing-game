import { lapsFor } from '../shared/tuning.js'

// The camera can follow a finisher beyond the line. Keep close rivals
// alongside through the flag, then retire them from both picture and mix.
// Use unwrapped distance so a car a lap ahead cannot reappear at the seam.
export function onCourse(car, focus, track) {
  if (car.finish == null || car === focus || (car.id != null && car.id === focus.id)) return true
  return car.s - focus.s < 210 && car.s < track.length * lapsFor(track, focus) + 150
}

// A driver just over the start line can be inches ahead, even on a
// different displayed lap. Subtract the actual road gap before counting
// circuits. This also works in reverse when watching a rival in replay.
export function trafficLaps(car, focus, track, gap) {
  return Math.round((car.s - focus.s - gap) / track.length) || 0
}

// A rack around the next bend may belong to the next lap. A finisher
// and anyone on their final straight cannot collect beyond the flag.
export function inPlay(focus, track, gap) {
  // The driver can pass an unclaimed device before the chase camera does.
  return gap > -6 && gap < 170 && focus.finish == null && focus.s + gap < track.length * lapsFor(track, focus)
}
