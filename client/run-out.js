import { LAPS } from '../shared/tuning.js'

// The camera can follow a finisher beyond the line. Keep close rivals
// alongside through the flag, then retire them from both picture and mix.
// Use unwrapped distance so a car a lap ahead cannot reappear at the seam.
export function onCourse(car, focus, track) {
  if (car.finish == null || car === focus || (car.id != null && car.id === focus.id)) return true
  return car.s - focus.s < 210 && car.s < track.length * LAPS + 150
}
