// Keep the player's authoritative car attached to prediction and scoring.
// Only the camera, local mix and broadcast strip follow another driver.
import { raceTime } from './records.js'
import { lapsFor } from '../shared/tuning.js'
import { trackFor } from '../shared/track.js'
import { icon } from './icons.js'

export function finishDirector() {
  let target,
    request = 0
  return {
    get active() {
      return !!target
    },
    get subject() {
      return target
    },
    cycle(step) {
      if (target) request += step
    },
    reset() {
      request = 0
      target = null
    },
    follow(race, me, remaining) {
      if (me.finish == null || race.time - me.finish < 1.75 || (!target && remaining < 1.3)) return me
      // Keep a chosen angle through a pass. Prefer a live human on cuts,
      // but include the rest of the field when cycling through the grid.
      const running = race.cars.filter(c => c.finish == null).sort((a, b) => a.rank - b.rank)
      const current = running.find(c => c.id === target?.id)
      const next = current ?? running.find(c => !c.bot) ?? running[0]
      if (next && request) {
        const n = running.length
        target = running[(running.indexOf(next) + (request % n) + n) % n]
      } else target = next
      request = 0
      return target ?? me
    }
  }
}

export function finishCamera(hud, touch) {
  const camera = finishDirector()
  const panel = document.createElement('aside')
  panel.className = 'finish-cam'
  panel.hidden = true
  panel.setAttribute('aria-label', 'Finish camera')
  panel.innerHTML = `<div class="fc-result"><b></b><div><small>Your finish</small><span></span></div></div>
    <div class="fc-view">
    <button type="button" aria-label="Watch previous driver" title="Previous driver (← / LB)">${icon('prev')}</button>
    <div aria-live="polite"><small>On board</small><strong></strong></div>
    <button type="button" aria-label="Watch next driver" title="Next driver (→ / RB)">${icon('next')}</button>
    </div>
    <div class="fc-distance"><small>To flag</small><span></span></div>
    <div class="fc-limit"><small>Time left</small><span></span></div>`
  document.body.append(panel)
  const [rank, driver] = [panel.querySelector('b'), panel.querySelector('strong')]
  const [time, distance, limit] = panel.querySelectorAll('span')
  const [previous, next] = panel.querySelectorAll('button')
  previous.onclick = () => camera.cycle(-1)
  next.onclick = () => camera.cycle(1)
  function draw(node, text) {
    if (node.textContent !== text) node.textContent = text
  }
  function reset() {
    camera.reset()
    panel.hidden = true
  }
  return {
    reset,
    cycle: camera.cycle,
    get subject() {
      return camera.subject
    },
    get active() {
      return camera.active
    },
    update(race, me, remaining, controller) {
      const focus = camera.follow(race, me, remaining)
      const watching = focus !== me
      if (hud.hidden !== !!me.finish) hud.hidden = !!me.finish
      if (touch.hidden !== !!me.finish) touch.hidden = !!me.finish
      if (panel.hidden === watching) panel.hidden = !watching
      if (!watching) return me
      draw(rank, 'P' + me.rank)
      draw(time, raceTime(me.finish, 2))
      draw(driver, 'P' + focus.rank + ' · ' + focus.name)
      draw(distance, Math.max(0, Math.ceil(lapsFor(race.track) * trackFor(race.track).length - focus.s)) + ' m')
      draw(limit, Math.max(0, Math.ceil(remaining)) + ' s')
      const single = !race.cars.some(c => c !== focus && c.finish == null)
      if (previous.disabled !== single) previous.disabled = next.disabled = single
      if (panel.classList.contains('fc-pad') !== controller) panel.classList.toggle('fc-pad', controller)
      if (panel.style.getPropertyValue('--paint') !== focus.color)
        panel.style.setProperty('--paint', focus.color)
      return focus
    }
  }
}
