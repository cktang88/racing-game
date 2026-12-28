import { predictCar, coastSteer, DT } from '../shared/sim.js'
import { resolveCars } from '../shared/contacts.js'
import { limitsAt } from '../shared/course.js'
import { trackFor } from '../shared/track.js'
import { raceTime, beatsClock } from './records.js'

// The room closes the instant its final human finishes. Give that car the
// same crossing as an early finisher without extending the server's timer.
// Never step the scored race, invent another finisher or append to a replay.
const seconds = 1.45
export function finalRoll(race, me, now) {
  if (me.finish == null || race.time - me.finish >= seconds) return null
  const view = { ...race, cars: race.cars.map(car => ({ ...car })), projectiles: [] }
  const driver = view.cars[race.cars.indexOf(me)]
  const end = me.finish + seconds
  const created = race.time
  const steering = { steer: 0 }
  const length = trackFor(race.track).length
  return {
    view,
    driver,
    advance(stamp) {
      const target = created + Math.max(0, stamp - now) / 1000
      if (target >= end) return false
      while (view.time + DT <= target) {
        for (const car of view.cars) {
          car.previousS = car.s
          steering.steer = coastSteer(car.x)
          predictCar(car, steering, DT)
        }
        resolveCars(view.cars, DT, null, limitsAt, length)
        view.time += DT
      }
      return true
    }
  }
}

// The timing strip uses exactly the finish and place that the server (or
// local 60 Hz race) recorded. An interpolated position cannot trigger it.
export function finishCaption(me, best) {
  if (me.finish == null) return null
  const faster = beatsClock(me.finish, best)
  const title = me.assisted ? 'Finish' : me.rank === 1 ? 'Victory' : me.rank <= 3 ? 'Podium' : 'Finish'
  return {
    position: 'P' + me.rank,
    title,
    time: raceTime(me.finish),
    clock: me.assisted ? 'AI relay' : faster ? 'Personal best' : 'Race time'
  }
}

export function crossing() {
  const panel = document.createElement('aside')
  panel.className = 'flag-time'
  panel.setAttribute('role', 'status')
  panel.setAttribute('aria-atomic', 'true')
  panel.hidden = true
  panel.innerHTML = `<b></b><span></span><div><small></small><strong></strong></div>`
  document.body.append(panel)
  const [position, title, clock, time] = panel.querySelectorAll('b,span,small,strong')
  return {
    hide() {
      if (!panel.hidden) panel.hidden = true
    },
    draw(me, best) {
      if (!panel.hidden) return
      const caption = finishCaption(me, best)
      if (!caption) return
      position.textContent = caption.position
      title.textContent = caption.title
      clock.textContent = caption.clock
      time.textContent = caption.time
      panel.dataset.place = me.rank
      panel.hidden = false
    }
  }
}
