import { POWERS, powerFor } from '../shared/powers.js'
import { icon } from './icons.js'
import './abilities.css'

export function equipped(driver) {
  const p = powerFor(driver),
    { name, description } = POWERS[p]
  return `<button type="button" class="trait" data-act="abilities" aria-label="Change power, ${name}. ${description}">
    ${icon(p)}<b>${name}</b><span>${description}</span>${icon('next')}</button>`
}

export function abilities(driver, modelName) {
  const choices = Object.entries(POWERS)
  function group(type, label, color) {
    const buttons = choices
      .filter(([, power]) => power.group === type)
      .map(([key, power]) => {
        const selected = key === powerFor(driver)
        return `<button data-power="${key}" aria-pressed="${selected}" class="ability">
      ${icon(key)}<span><b>${power.name}</b>${power.description}</span>
      ${selected ? '<i aria-hidden="true">✓</i>' : ''}</button>`
      })
      .join('')
    return `<section style="--accent:${color}"><h3>${label}</h3>${buttons}</section>`
  }
  return `<header class="power-title">
    <h2>Driver power</h2><span>${modelName} &nbsp; / &nbsp; Choose one</span>
    </header>
    <div class="power-groups">
      ${group('Pack', 'Run with the pack', '#30e7ff')}
      ${group('Line', 'Master the line', '#ffca46')}
      ${group('Contact', 'Win the fight', '#ff7256')}
    </div>
    <button class="factory" aria-pressed="${driver.power === 'factory'}" data-power="factory">${icon('garage')} Factory setup · ${POWERS[driver.model].name} ${icon('go')}</button>`
}
