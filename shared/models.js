// Handling packages use SI units. Matchups are independent of chassis
// cosmetics and power choice. Keep the mass and collision envelope common.
export const CARS = {
  pack: {
    name: 'Vespro GT',
    advantage: 'Quick launch',
    acceleration: 20.4,
    boostAcceleration: 43,
    cruise: 50,
    grip: 1,
    response: 16,
    driftCharge: 0
  },
  pursuit: {
    name: 'Falco S',
    advantage: 'High top speed',
    acceleration: 15.6,
    boostAcceleration: 37,
    cruise: 50.8,
    grip: 0.975,
    response: 15,
    driftCharge: 0
  },
  flow: {
    name: 'Sirena R',
    advantage: 'Agile drifter',
    acceleration: 17,
    boostAcceleration: 40,
    cruise: 50,
    grip: 1.105,
    response: 20,
    driftCharge: 2.4
  }
}
export const MODELS = Object.keys(CARS)
