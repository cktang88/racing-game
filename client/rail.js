// The visible vehicles and the passing sound share metres and seconds.
export const expressOrigin = [68, 2.56, 321]
export const oreLine = { station: 953, deck: 18, spacing: 10.2, speed: 10.3 }
export function oreTravel(t) {
  return oreLine.spacing - ((t * oreLine.speed) % (oreLine.spacing * 2))
}

const itinerary = [
  [-36, 1.8, 6.1],
  [13.71, 7.4, 5.2],
  [41.5, 1.8, 5.2],
  [13.71, 7.4, 6.1]
]
const cycle = itinerary.reduce((n, [, dwell, travel]) => n + dwell + travel, 0)
export function shuttle(car, t) {
  let sec = (t + 7.47) % cycle
  for (let i = 0; i < itinerary.length; i++) {
    const [at, dwell, travel] = itinerary[i]
    if (sec < dwell) {
      car.surge = at
      car.speed = 0
      return
    }
    sec -= dwell
    if (sec < travel) {
      const next = itinerary[(i + 1) % itinerary.length][0]
      const u = sec / travel
      car.surge = at + (next - at) * (0.5 - 0.5 * Math.cos(u * Math.PI))
      car.speed = ((next - at) * Math.sin(u * Math.PI) * Math.PI) / (2 * travel)
      return
    }
    sec -= travel
  }
}
