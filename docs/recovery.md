# Catch-up on corner entry

## Distant drivers

The [current allowances](driving.md#drive) apply only to people. Bots and stand-ins get no assistance at any deficit. On each simulation tick, the server samples all positions before resolving any weapons or contacts. A finished leader stays at the line for this calculation. The client repeats it when predicting between server updates. Only the distinction between a held manual drift and an automatic slide needs a separate bit on the wire.

The [three-car check](recovery-field.csv) ran the same factory Vespro GT on all six circuits with both starting orders. The skilled script beat both weaker scripts in 12 of 12 races. The median lead was 14.97 seconds and the smallest was 9.12 seconds. Only the two Spire races reached auto-drift, with at least one driver using it for 24.15 and 22.17 seconds respectively. This checks a fixed set of driving styles and seeds. It cannot establish win rates for human players.

Run `node scripts/recovery-field.mjs` to repeat that check. Run `node --test test/relief.test.js test/prediction.test.js` for staged gaps, unassisted bots, coasting, contacts and steering corrections.

## Earlier corner tests

The measurements below predate shared catch-up. See the [192-race comparison](bots.md) for the effect of extending the same assistance to bots, which has since been removed.

At the same radius, 20% more speed demands 44% more lateral force. Applying the full bonus through a bend meant the tyres could saturate much sooner than a driver expected.

The [80/15/5 weighting](driving.md) still sets the allowance. Before applying it, the simulation looks at the current curve and eight points ahead, up to 90 m along the selected route. It reserves 11% of lateral grip and works backward from each bend using a conservative 18 m/s² of natural deceleration and a 0.16 s buffer. The tightest point limits only the extra speed. It can taper all the way to zero. The extra acceleration still helps at low speed, then blends into the same limit as the car gets back up to pace.

Full assistance remains available on clear straights. The preview never presses the brake, spends a boost, steers or lowers the original speed target. Arriving too fast on engine power alone still requires driver action. The server, offline simulation and client prediction all use the same calculation.

## One lap at maximum assistance

[Individual results](delta-results/novice-laps.csv) cover five cars, five deterministic novice inputs per car and all six circuits. The driver adjusts inputs to the current state. Each test pins the assistance factor for one lap with no traffic, roadside props or weapons. Pads, drift rules, rails, ramps and shoulders stay live. The fixed version uses the previous speed multiplier. Both versions use the same current courses, launch times and collision penalties.

| Version | Mean lap | Mean understeer | Mean rail contact |
|---|---:|---:|---:|
| Fixed bonus | 73.56 s | 11.36 s | 1.53 s |
| Preview bonus | 74.40 s | 6.16 s | 1.43 s |
| Current physics, no assist | 82.94 s | 5.83 s | 1.95 s |

The preview gave back 0.84 seconds of the previous lap advantage. It cut time in understeer by 46% and rail contact by 7%. In 149 of 150 paired tests, the assisted lap beat the unassisted time. Individual laps could still have more wall contact. Understeer counts frames above 0.1 and contact counts frames with a nonzero scrape.

Run `node scripts/recovery-check.mjs` on the current checkout. To reproduce the fixed version set `const room = 1` in `predictCar` in an isolated copy and run the same script.

## Three-player races

With actual gap weighting, the skilled scripted driver won 60 of 60 races against two novices and 49 of 60 against a competent keyboard driver and a novice. With help disabled the same counts were 60 and 50. All 720 entries finished. This test covers one seed, two grid orders, five models and six circuits. It cannot predict human win rates.

Run `node scripts/skill-check.mjs 1 3` for the paired 240 races. See also the [Via Imperia grid retest](delta-balance.md).
