# Earning a lead

A missed pad, a late apex and a collision should be visible in the next split. A player can let the road carry the basic turn and still has to find a fast line. The Tour grid leaves room to learn that line. The faster grids take more opportunities to attack. The grid has no variable pace handicap.

## Getting more from the car

- Aim at the lead car's exhaust. A tow recharges the tank. To pass, move out and spend that charge. The effect fades away between 31 and 66 m and outside the narrow wake. Cars on another fork or well above the road can't tow you.
- Hold a slide in the direction of a corner on its inside half. The car banks more through a long, controlled arc. An early flick, wall contact, braking and leaving the racing surface can waste the exit.
- Enter a long straight on boost. A free burst from a pad, jump or Turbo carries extra speed and doesn't drain your manual reserve. Start a new manual burst with at least 17% charge. Keep the button down to use the rest.
- The road supplies the base turn and softens sustained outward steering. Choosing a quicker line and keeping clear of the barriers stays in the driver's hands.

## The first change to the pace model

Matched checkpoint against commit 385fd30. These are simulation results from the three original bodies before the revised pickup layout, further power and body work and a one-frame boost timer correction. They describe the effect of this tuning step. They don't predict a player's results.

The equal-driving suite ran 243 eight-seat races on each revision, varying circuit, input style, seed and equipment. The previous wake added speed even in another lane. It made a fast leader an easy target. The revised draft pays charge and requires alignment.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Mean gap between consecutive cars | 5.09 m | 17.46 m |
| Median gap between consecutive cars | 3.80 m | 12.08 m |
| Median lead | 3.13 m | 23.53 m |
| Mean winning margin | 0.053 s | 0.592 s |
| Finishes within a tenth | 216 / 243 | 32 / 243 |
| Winner's longest continuous spell in first, mean | 6.11 s | 24.56 s |

A separate 738-race Sport suite varied the quality of the driving. The hardest script targeted ramps and boost strips, set up clean lines and used items. Straight running included boost. Scripted drivers used the normal controls.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Best solo script wins | 54 / 54 | 54 / 54 |
| Straight running wins | 18 / 54 | 0 / 54 |
| Frequent steering error wins | 39 / 54 | 5 / 54 |
| Attentive script beats a novice or error-prone driver in a shared race | 98 / 108 | 107 / 108 |
| Median gap, mixed eight-driver field | 16.07 m | 38.19 m |
| Mean gap across the top four, mixed field | 8.88 m | 35.50 m |
| Longest stretch alone for a new driver, mixed field | 13.79 s | 19.03 s |

The tradeoff is real. The closest fields opened up by more than three times. Mixed fields already had large gaps near the back. Their median gap increased by 2.38 times, and less experienced drivers sometimes spent longer running alone.

Run `node --test test/pace.test.js test/prediction.test.js` to exercise the line, boost, opponent pace and network forecast checks on the current code.
