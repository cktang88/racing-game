export const marks = {
  bolt: 'M14 1 3 14h7l-1 9 12-14h-8z',
  shield: 'M12 1 3 5v6q1 8 9 12 8-4 9-12V5zm0 4 5.5 2.3V11q0 4-5.5 8z',
  mine: 'M8 6 10 1 13 6 19 4 18 10 24 13 18 15 18 22 12 18 7 22 6 16 0 14 5 10 3 4Z',
  turbo: 'M2 8 12 1l10 7v6L12 7 2 14zm0 10 10-7 10 7v6l-10-7-10 7z',
  volley:
    'M12 1l3.2 6.8h-2v13h-2.6v-13H9zM1.7 6l6.1 3.2-1.9.9 3.4 8.4-2.2.9-3.3-8.4-1.9.8ZM22.3 6l-6.1 3.2 1.9.9-3.4 8.4 2.2.9 3.3-8.4 1.9.8Z',
  pulse:
    'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22m0 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10',
  slick: 'M12 1C10 6 4 10 4 15A8 8 0 0 0 20 15C20 10 14 6 12 1M8 12q-1 6 5 7Q5 21 8 12',
  hop: 'M1 10 12 1 23 10H15V17H9V10ZM5 20H19V23H5Z',
  siphon: 'M2 3H8V13Q8 20 16 14V3H22V14C22 26 2 26 2 14ZM4 5V9H6V5ZM18 5V9H20V5Z',
  phase: 'M3 21V11a9 9 0 1 1 18 0V21L17 18 14 22 10 18 7 21 5 19ZM7 9h3v5H7ZM14 9h3v5h-3Z',
  wave: 'M2 3 12 10 22 3V9L12 16 2 9ZM2 12 12 19 22 12V17L12 24 2 17Z',
  cell: 'M5 5H9V2H15V5H19V22H5ZM8 8V11H16V8ZM8 13V15H16V13ZM8 17V19H16V17Z'
}
export const itemIcon = name =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="${marks[name]}"/></svg>`
