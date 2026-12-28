import { asset } from './assets.js'
import { POWERS, factoryPower, powerFor } from '../shared/powers.js'
import { icon } from './icons.js'
import { ink } from './power-ink.js'
import { guide, recovery, swapTip } from './power-guide.js'
import './abilities.css'

export function equipped(driver) {
  const p = powerFor(driver),
    { name, description } = POWERS[p]
  return `<button type="button" class="trait" data-act="abilities" aria-label="Change power, ${name}. ${description}">
    ${icon(p)}<b>${name}</b><span>${description}</span>${icon('next')}</button>`
}

const order = Object.keys(guide)
const number = id => String(order.indexOf(id) + 1).padStart(2, '0')

function profile(id) {
  const { name } = POWERS[id]
  const [, text, value, label, second, extra] = guide[id]
  const wait = recovery(id)
  return `<div class="talent-frame">
    <img alt="" width="800" height="500" src="${asset('/powers/' + id + '.webp')}" draggable="false">
    <span>${id === 'swap' ? 'Manual' : 'Automatic'}${wait ? ' · ' + wait + ' s cooldown' : ''}</span>
    <em aria-hidden="true">${number(id)}</em>
  </div>
  <div class="talent-text">
    <h3>${icon(id)}${name}</h3>
    <p>${text}</p>
    <dl><div><dt>${label}</dt><dd>${value}</dd></div><div><dt>${extra}</dt><dd>${second}</dd></div></dl>
  </div>`
}

export function abilities(driver, modelName) {
  const picked = powerFor(driver)
  const base = factoryPower(driver.model)
  const cells = order
    .map(key => {
      const { name } = POWERS[key]
      const selected = key === picked
      return `<button data-power="${key}" aria-pressed="${selected}" class="ability" style="--accent:${ink[key]}">
      ${icon(key)}<span><b>${name}</b>${guide[key][0]}</span>
      ${selected ? '<i aria-hidden="true">✓</i>' : ''}</button>`
    })
    .join('')
  return `<header class="power-title">
    <h2>Driver power</h2><span>${modelName} &nbsp; / &nbsp; Choose one</span>
    </header>
    <div class="power-choice">
      <div class="power-groups">${cells}</div>
      <section class="power-detail" aria-live="polite" aria-atomic="true" data-id="${picked}" style="--accent:${ink[picked]}">${profile(picked)}</section>
    </div>
    <footer class="power-foot">
      <button class="factory" aria-pressed="${driver.power === 'factory'}" data-power="factory" data-stock="${base}">${icon('garage')} Factory · ${POWERS[base].name} ${icon('go')}</button>
      <span class="power-tip">Select to equip</span>
    </footer>`
}

// Listeners belong to this opening of the dialog. Keyboard, D-pad and
// pointer hover all drive the same live profile. Touch has no hover, so
// the first tap inspects the choice and a second tap equips it.
export function powerPreview(dialog, swap = 'Q') {
  const profilePanel = dialog.querySelector('.power-detail')
  const showSwap = () => {
    if (profilePanel.dataset.id !== 'swap') return
    const paragraph = profilePanel.querySelector('p')
    paragraph.textContent = swapTip(swap)
  }
  showSwap()
  const list = dialog.querySelector('.power-groups')
  const tip = dialog.querySelector('.power-tip')
  let armed, source
  const preview = button => {
    const key = button.dataset.stock || button.dataset.power
    if (profilePanel.dataset.id === key) return
    profilePanel.dataset.id = key
    profilePanel.style.setProperty('--accent', ink[key])
    profilePanel.innerHTML = profile(key)
    showSwap()
    list.querySelector('.preview')?.classList.remove('preview')
    list.querySelector(`[data-power="${key}"]`).classList.add('preview')
    if (armed !== key) {
      armed = null
      tip.textContent = 'Select to equip'
    }
  }
  for (const b of dialog.querySelectorAll('[data-power]')) {
    b.addEventListener('focus', () => preview(b))
    b.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') preview(b)
    })
    b.addEventListener('pointerdown', e => {
      source = e.pointerType
    })
    b.addEventListener('click', e => {
      const touch = e.pointerType === 'touch' || (e.detail > 0 && !e.pointerType && source === 'touch')
      if (!touch || b.dataset.stock || armed === b.dataset.power) return
      e.stopPropagation()
      preview(b)
      armed = b.dataset.power
      tip.textContent = 'Tap again to equip'
    })
  }
}
