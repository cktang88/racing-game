// The two left-to-right bends open onto level ground beside the inside
// of the returning turn. Keep the 70 m runouts clear of both racing lines.
// Portrait screens need a different lead on the tighter market approach.
export const tournaments = [
  { station: 2910, side: 1, offset: 18.5, rise: 0.45, yaw: 5.17, portraitLead: 55, minLead: 37 },
  { station: 3320, side: 1, offset: 18, rise: 0.05, yaw: 3, portraitLead: 73, minLead: 92 }
]

const sites = new Map(tournaments.map(site => [site.station, site]))

export function tournament(station = tournaments[0].station) {
  return sites.get(station)
}
