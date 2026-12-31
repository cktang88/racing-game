# Reading pickups and defending against shots

## Six-item race

Eight rows on each circuit offer three visible choices. Each of the six items appears four times per lap. Look for Turbo in every other row. The average spacing is 349–368 metres, depending on the circuit. All rows have at least one attack, plus either a speed reward, a jump or a defense. No roll depends on position. The slot reopens for the next driver after 0.38 seconds. Driving into a different pickup swaps the one you hold. It used to be ignored, while the picture still sank into its pad as if you had taken it. Each circuit uses the same pool in a different sequence.

| Pickup | Play |
| --- | --- |
| Bolt | Tracks within 130 m ahead and 9 m across. A hit cuts speed by 40% and interrupts boost for one second. A fast initial turn lasts 80 ms, then the fins lose authority. The last 13.6 m are straight. |
| Mine | Drop a 15-second trap with a 2.35 m lateral reach and the same impact as Bolt on your pursuer's line, 3.5 m behind you. |
| Shield | Block one attack in ten seconds and turn the impact into 2 s of boost. |
| Turbo | Get 2.65 seconds of full free boost. |
| Pulse | Push rivals sideways, cut their speed by 45% and slow them for 1.2 seconds and clear hostile shots within 36 m on the same road. Get a 0.85 s burst even on an empty road. |
| High jump | Clear a rival or trap. Get 2.15 seconds of boost on landing. |

The [moving threat test](../test/threat.test.js) fires a Bolt from 43 m behind each model. Drivers can dodge in either direction after a 350 ms reaction time. Holding the centre line takes a hit.

### When a rival gets there first

On Nami at 212 km/h the centre Bolt and right Mine once appeared at full intensity 3.42 m ahead. The driver collected the Bolt one video frame later. The Mine vanished after two frames, even though it was still in view.

A spent pad now lights up gradually during the last 0.22 s of its 0.38 s cooldown. Only a ready item rises into view. In multiplayer and replays the light estimates the time since the lane went dark. The item itself waits for confirmation from the server or recording. If the driver passes the empty pad, a late reactivation cannot light up the item behind the car. Missed devices settle into their pads over the last six metres before they leave the shot. These changes affect the picture only. The server still uses the same time and reach for every driver.

## Earlier twelve-item review

The following artwork and timing notes refer to the original race pool and its earlier handling model.

At 55 m/s a driver covers 47 m in 0.85 seconds. In a straight-line probe at that initial speed, full steering from the centre took 0.47–0.50 seconds to reach an adjacent pickup's collection radius. At 12 m the driver has only 0.22 seconds left. The useful test of a silhouette is the one near the start of that decision.

## Art and interface

- A mine could present its dark underside to the chase camera, particularly on the centre lane near 476 m on Caldera Run. Applying spin in local space before a stable forward tilt keeps the beacon visible. Three matching before-and-after views retained 105 draws and 335,622 triangles for the complete scene in the reviewed build. This is a geometry comparison, independent of frame rate.
- The orange tips of Volley merge at a distance. Siphon needs its green ring to distinguish it from Bolt. A small action cue in the held slot helps explain unfamiliar shapes such as Phase and Backfire.
- The threat strip displays the nearest likely rear hit. Its bar shrinks with estimated time to contact. The amber chevrons and dark surround invert to white on red inside 0.48 seconds. In short touch landscape, the warning takes priority over transient notices so it leaves the car and controls visible.
- A UI fixture with actual HUD markup, a static Nami image, a held item and a race notice checked 14 viewport sizes from 320 × 568 through 1920 × 1080, each with touch and keyboard layouts. The alert remained clear of the other visible HUD elements. This check excludes physical phone ergonomics and network latency.

## Counterplay

The original chase camera offered little opportunity to see a Bolt from behind. Even at the rendering limit of 12 m behind the player, a Bolt closing at 47 m/s is only 0.20 seconds away from the collision plane. Its body may still be outside the camera view. In 27 original races, only 135 of 332 attributable rear-attack hits took at least 0.70 seconds to arrive from launch. This sample counts hits across the whole grid and excludes shots with multiple plausible launches from the same driver.

| Attack | Original median time from launch to hit | First successful dodge before | First successful dodge now |
| ------ | --------------------------------------- | ----------------------------- | -------------------------- |
| Bolt   | 0.617 s                                 | 31–33 m                       | 19–21 m                    |
| Siphon | 0.650 s                                 | 54 m or farther               | 19–21 m                    |
| Volley | 0.517 s                                 | 31–34 m                       | 31–34 m                    |

These are the first successes in one-metre steps between 2 m and 62 m. The test starts at 16 m on Costa Lido at 55 m/s, neutral steering, zero lateral speed, and a shot directly behind the player. It applies full steering immediately, trying each direction with each of the three models. Two original Siphon cases failed throughout the tested range. These controlled results exclude reaction time and traffic. Close-range attacks can still land.

Bolt and Siphon stop correcting laterally within 10 m and 21 m of the nearest target respectively. The first eligible driver screens cars beyond them during the final approach. An earlier 18 m Bolt cutoff made an ordinary shot from 20 m miss a target offset by 2.3 m, so the final setting preserves the close shot and shield interaction. Volley keeps its three diverging paths.

The warning estimates contact over the next 1.25 seconds if the driver holds the current line. It checks route, closing speed, shot lifetime, guidance target, lateral reach and protection. One audio cue can play per projectile, with 900 ms between cues across the field. An attack first seen less than 150 ms before contact gets only the impact feedback. The strip is suppressed during a stale connection. A change of line, a new target or an intervening car can avert a warned hit.

The renderer advances a copy of each projectile using the same motion logic as the server. This includes the reverse transition off a shortcut, lateral Volley travel, guided flight, expiry and road boundaries. Only the server resolves impacts. [Regression tests](../test/threat.test.js) cover the six branch crossings, aiming rules, dodges, alerts, audio limits and mine orientation.

## Race balance

The paired benchmark used three circuits, three car models, the Pack Leader, Flow and Pursuit powers, and five control scripts against seven bots. Each side had 135 races. The earlier side used the widened slipstream with the original guided shots. The scripts do not read the HUD or react to the new alerts.

| Control script                | Mean place before | Mean place after | Within 25 m of a rival after | Wins after |
| ----------------------------- | ----------------- | ---------------- | ---------------------------- | ---------- |
| Throttle                      | 5.96              | 5.74             | 85.93%                       | 0          |
| Periodic boost                | 5.74              | 5.63             | 91.22%                       | 0          |
| Occasional steering and items | 3.59              | 3.85             | 85.96%                       | 0          |
| Drift                         | 1.96              | 2.07             | 75.37%                       | 1          |
| Precision                     | 1.70              | 1.63             | 70.59%                       | 10         |

No player script finished eighth in either sample. In one Caldera Run case the periodic boost driver spent 34.7 seconds without a rival on the same route within 25 m and finished fourth. Two precision runs had similarly long gaps while winning. The occasional steering script lost about a quarter of a place on average. This matters when comparing later changes to steering and item balance. Scripted outcomes cannot establish how often a first-time human player will win.

Run the same matrix from the repository root.

```sh
MATRIX=cars PROFILES=gas,boost,novice,drift,precision node docs/driving-benchmark.mjs
```

## Sharing a tick

At 60 Hz two item actions can arrive on the same tick. The tests reverse driver order and compare the actual inventory, speed, protection and earned rewards. Three cases changed during the review.

- [Copycat](../test/copycat.test.js) can spend an item at the same instant as a rival. Both slots empty before the copy check. The nearest original use within 20 m of the same road is eligible. Two copies cannot feed each other.
- [Pulse](../test/pulse.test.js) still resolves after shields and before movement. The closest opposing Pulse gets credit for a hit or cleared shot. Two Bullseye drivers trading hits each keep their earned burst after damage. In the original duel the later driver in the lobby could gain up to 19 m in a second.
- [Projectiles and pickups](../test/projectile-fairness.test.js) use progress and position. With the same two drivers at 45 m/s, 4.5 m apart, a simultaneous Bolt and Mine used to leave only one driver with 1.95 s of thrust. Damage now settles before either Bullseye payout. For overlapping targets already inside the hit volume we estimate which contact started first that tick, then compare distance. This estimate uses local velocities near branch transitions and impacts. It does not extend the hit volume. At a contested pickup, progress wins first. The closer line takes priority for cars exactly abreast. Exact ties use driver ID.

The projectile sweep covered 18,432 exchanges across 24 field orders and both projectile orders. The 73,728 driver results included 14,688 hits and 5,664 parries. Protection, damage, credit and speed were invariant under these permutations.

## Comparison material

[Nintendo's item guide](https://mariokart8.nintendo.com/) gives each attack a short action description. [Magical Athlete](https://www.cmyk.games/products/magical-athlete) emphasizes a distinct rule for each participant. The [saved source index](reference-urls.json) includes the publisher galleries used to compare compact split-screen markers in Horizon Chase Turbo, trail brightness in Asphalt Legends, reflection breakup in Hot Wheels Unleashed 2 and exhaust lighting in Need for Speed Hot Pursuit Remastered. Promotional images support art comparisons only. The game uses original item geometry and effects.
