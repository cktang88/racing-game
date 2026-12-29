# Catch-up on corner entry

At the same radius, 20% more speed demands 44% more lateral force. Applying the full bonus through a bend meant the tyres could saturate much sooner than a driver expected.

The [80/15/5 weighting](driving.md) still sets the allowance. Before applying it, the simulation looks at the current curve and eight points ahead, up to 90 m along the selected route. It reserves 11% of lateral grip and works backward from each bend using a conservative 18 m/s² of natural deceleration and a 0.16 s buffer. The tightest point limits only the extra speed. It can taper all the way to zero. The extra acceleration still helps at low speed, then blends into the same limit as the car gets back up to pace.

Full assistance remains available on clear straights. The preview never presses the brake, spends a boost, steers or lowers the original speed target. Arriving too fast on engine power alone still requires driver action. The server, offline simulation and client prediction all use the same calculation.

## One lap at maximum assistance

[Individual results](delta-results/novice-laps.csv) cover five cars, five deterministic novice inputs per car and all six circuits. The driver adjusts inputs to the current state. Each test pins the assistance factor for one lap with no traffic, roadside props or weapons. Pads, drift rules, rails, ramps and shoulders stay live. The fixed version uses the previous speed multiplier. The preview version includes the final Delta corner adjustment.

| Version | Mean lap | Mean understeer | Mean rail contact |
|---|---:|---:|---:|
| Fixed bonus | 67.43 s | 14.57 s | 1.94 s |
| Preview bonus | 68.96 s | 7.62 s | 1.43 s |
| Current physics, no assist | 76.33 s | 7.55 s | 1.77 s |

The preview gave back 1.53 seconds of the previous lap advantage. It cut time in understeer by 48% and rail contact by 26%. All 150 assisted runs beat their paired unassisted time. Individual laps could still have more wall contact. The mean improvement in rail contact was smallest on Delta, from 1.97 s without help to 1.93 s with the preview. Understeer counts frames above 0.1 and contact counts frames with a nonzero scrape.

Run `node scripts/recovery-check.mjs` on the current checkout. To reproduce the fixed version copy the script into a checkout of `9e17723`.

## Three-player races

With actual gap weighting, the skilled scripted driver won 60 of 60 races against two novices and 49 of 60 against a competent keyboard driver and a novice. With help disabled the same counts were 60 and 54. All 720 entries finished. This test covers one seed, two grid orders, five models and six circuits. It cannot predict human win rates.

Run `node scripts/skill-check.mjs 1 3` for the paired 240 races. See also the [Delta grid retest](delta-balance.md).
