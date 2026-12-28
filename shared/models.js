// SI units. Body trim and power choice are independent of the drivetrain.
// Each reservoir reads in percent. At constant draw a full tank lasts
// tank seconds. The wheelbase and collision footprint are common.
export const CARS = {
  pack: {
    name: 'Vespro GT',
    advantage: 'Quick launch',
    acceleration: 24.8,
    boostAcceleration: 45,
    cruise: 50,
    brake: 44,
    pull: 20,
    tank: 3.85,
    grip: 1,
    corner: 1.42,
    response: 16,
    turn: 10,
    driftTurn: 6.7,
    slide: 0.32,
    driftCharge: 0
  },
  pursuit: {
    name: 'Falco S',
    advantage: 'High top speed',
    acceleration: 14.6,
    boostAcceleration: 38.5,
    cruise: 56.1,
    brake: 39,
    pull: 18.8,
    tank: 3.48,
    grip: 0.92,
    corner: 14.6,
    response: 11.5,
    turn: 9.3,
    driftTurn: 6.4,
    slide: 0.27,
    driftCharge: -1
  },
  flow: {
    name: 'Sirena R',
    advantage: 'Agile drifter',
    acceleration: 18.5,
    boostAcceleration: 41.5,
    cruise: 48.8,
    brake: 47,
    pull: 20.8,
    tank: 4.1,
    grip: 1.12,
    corner: 0.45,
    response: 23,
    turn: 11.35,
    driftTurn: 7.93,
    slide: 0.375,
    driftCharge: 5.6
  }
}
export const MODELS = Object.keys(CARS)
