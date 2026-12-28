# Chase camera review

The driver now sees the landing earlier on the Lido coast. In the original chase view the car climbed into the route markers as it left the ramp at 826 m. At 850.74 m the roof still overlapped the chevrons. The revised view holds the car lower and opens a clear line of sight to the inside mud patch. At the next shortcut merge, the road stays put as steering changes from a local lane to the full roadway.

## The chequered flag

The rear quarter shot waits for an official finish time. Over the next 1.42 seconds the default lens narrows by 3.8 degrees, moves down 63 cm and slides up to 1.86 m to the right. A rival in that lane reduces the movement, including a car approaching from behind or on a different lap. The camera keeps its regular view on tall phones and with reduced motion. Replay uses the race clock, so pausing a crossing also pauses the camera.

The first test on Costa Lido caught a wing filling the screen when a rival passed 2.5 m to the right and 3.5 m behind. With the lane check, the rival's hood stays in the lower right corner and the player's roof, lamps and tyres stay visible. The [lane checks](../test/chase-visibility.test.js) cover the moving pass and the [projection checks](../test/chase-camera.test.js) cover 19,080 positions across all three circuits, three lenses, two speeds, five lanes and two ride heights.

## How to judge the view

| Capture | What to watch |
| --- | --- |
| Lido, 826–867 m | Take the centre of the ramp. In Close with the raised chassis and Sky wing, the roof and wing should leave the far chevrons visible at the apex. In Chase the diffuser should stay in frame as the nose tips up. |
| Lido, 1,210 m and Nami, 1,088 m | Keep a fixed line through the shortcut exit on Lido and the entrance on Nami. Watch the white line, distant buildings and the next ramp. A discontinuity here makes a straight pass look like a steering error. |
| Caldera, 1,048 m | Two routes can be only a car width apart near a fork. Check nearby rivals in world space, including cars that have just changed road. |
| Lido, first lap at 181 m | Hold left and accelerate through the cones. The loose cone can pass within 20 cm of the lens. The tyre stack, next ramp and passing lane must remain legible. |
| Narrow phones | Compare Close, Chase and Wide with stock bodywork and a raised wing. Check the full chassis at the widest drift angle and the space over the roof. |
| Reduced motion | Holding the car pose fixed, steering, launch, impact and boost should leave the lens and camera transform unchanged. |

## Motion measurements

The comparison used identical poses with the ramp rules from `52aa8b6` and the camera from `4584cc7`. Six deterministic steering and boost scripts completed two laps at 60 Hz on each circuit. Each lens saw 68,617 ticks. The desktop figures use 16∶9. An additional 390 × 844 pass covered all three lenses.

| Measurement | Earlier camera | Revised camera |
| --- | ---: | ---: |
| Worst rotation at the shortcut coordinate change, all six roads and three presets | 8.18° | 0.29° |
| Largest single-tick rotation while changing road, desktop Chase | 9.58° | 1.59° |
| Largest single-tick horizontal shift of the driver, desktop Chase | 5.62% | 0.77% |
| Median car width, desktop Chase | 26.52% | 26.46% |
| Median distance from the top edge to the roof over jumps above 1.5 m, desktop Chase | 37.02% | 48.78% |
| Clipped stock body bounds across 411,702 projections | 262 | 0 |

The clipping check projected the conservative outline returned by `carOutline`. It excludes the boost trail, shield, particles, temporary suspension travel and HUD. A hard hop while boosting on Nami still moved the car vertically by 4.35% in one tick, up from a previous worst of 2.95%. That movement is concentrated at takeoff.

The static scenery check cast 13 rays per view toward the roof, lights, wheels and body. Across 740,424 views there were no blocked centre rays. Launch rails and lighting occasionally crossed up to three peripheral rays. The updated ramp physics already removed the severe ramp intersections before changing the camera.

A separate replay advanced actual rolling cones, bouncing barrels and split barricades. Before fading, 141 views blocked at least four of 13 points. After fading there were no such views when summing opacity along the sightlines. The worst residual geometric overlap was five rays and the highest weighted total was 2.76. These estimates measure obstruction at sample points. The screen area affected by each hit varies. The camera changes have no effect on steering, collisions, items, drafting or rank.

## Framing references

Publisher images and original links are indexed in [the gallery](modern-refs.json). The day and night HUD images in [The Crew Motorfest][2698940-01] and [its city race][2698940-02] show a car roughly 31% and 25% of the frame width. In [Need for Speed Heat][1222680-02], the yellow spoiler crosses the lower part of the road while the traffic ahead remains visible. These images informed the default and close presets. [Asphalt Legends][1815780-03] and [Screamer][2814990-04] show how to separate the rear silhouette from exhaust light. Their promotional angles are useful for lighting and body detail.

## Chase at speed

At 495 m on the Lido route the standard street car occupied 29.6% of a 16∶9 frame at 48 m/s. At 67 m/s with a sustained boost it occupied 26.2%. Close covered 32.5% and 28.8% at the same points. Wide stayed at 19.3% and 16.0%. These are projected body outlines. The field of view, pitch, path direction and wheelbase all affect the apparent size.

An initial shorter boom cut off the largest wing setup in 27 of 68,617 simulated 16∶9 views. The final trial pulls back as a car turns sideways or climbs into the air. It also eases into the road shot after the lights and keeps the camera still under the reduced motion setting. Median car width in the 16∶9 chase sample went from 26.4% to 29.9%.

The trial covered six steering scripts on the three circuits, six envelopes combining all 60 body, chassis and spoiler builds, two aspect ratios (1.32 and 1.778) and all three cameras. None of the 2,470,212 projected outlines crossed a screen edge. A separate 341,442 projections at launchers kept the outline inside the screen. The sweeps check geometric framing. They cannot measure whether another driver or the HUD hides an apex.

## Turn preview and paused replays

The lens looks 38 m ahead and shares its pan limit with the rear axle. At Nami’s aquarium, 551.9 m into the lap, the point reached 600 ms later moved from 27 pixels outside the left edge to 29 pixels inside on a 390 × 844 phone. During a drift, edge blur follows travel even when the nose points away from the exit. The offset car in [Japanese Drift Master][1153410-04] and the signs through smoke in [CarX Street][1114150-01] helped judge those sightlines.

Five drivers on three circuits produced 39,100 identical 60 Hz poses for the camera at `60b7cdf0` and the revision in `8b3decd`. The comparison scores 36,506 samples after the first two seconds and before the last 60 m. Plate shifts are absolute changes per tick as a percentage of the corresponding screen dimension.

| Chase measurement | Earlier | Revised |
| --- | ---: | ---: |
| 390 × 844 samples with the projected line 600 ms ahead outside the horizontal frame | 1,341 | 431 |
| 16∶9 angular acceleration at p99 | 0.528°/tick² | 0.242°/tick² |
| 16∶9 horizontal plate shift at p99 | 0.70% | 0.81% |
| 16∶9 vertical plate shift at p99 | 1.09% | 1.02% |
| 16∶9 largest vertical plate shift | 4.59% | 4.85% |

The steadier horizon costs a little lateral movement. All 4,222,800 outline projections stayed in frame across 100 builds grouped into six envelopes, six aspect ratios and three presets. The projection does not measure occlusion. Reduced Motion traces matched the baseline on desktop and phone.

A paused replay can redraw with zero elapsed time after a resize or texture load. Across 3,915 paused redraws per aspect ratio, dropping the last turn correction moved the phone camera up to 11.4 cm and 0.77°. Reapplying it without advancing the filter kept the paused and next moving frames within 0.00001° of uninterrupted playback on both screens. Run `node --test test/chase-camera.test.js test/lens.test.js` for framing, replay, impact and shutter checks.

## Regression checks

Run `node --test test/chase-camera.test.js test/chase-visibility.test.js test/debris-camera.test.js` for both ends of every shortcut, actual jump trajectories, portrait framing, reduced motion, rival clearance, tumbling debris and respawn materials. Additional launch geometry and impact behaviour are covered by `test/launchers.test.js` and `test/impact-effects.test.js`.

[2698940-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[2698940-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.1920x1080.jpg?t=1791551745
[1222680-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222680/ss_6994870577a41882c458cd00d852d8092116c81c.1920x1080.jpg?t=1777414224
[1815780-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/c7c127df23ae3eeec23fc8fbcc3e00cda47017c9/ss_c7c127df23ae3eeec23fc8fbcc3e00cda47017c9.1920x1080.jpg?t=1797347796
[2814990-04]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2814990/73df4f6dcf6a14270488dbc904f5b3b2968bd2a1/ss_73df4f6dcf6a14270488dbc904f5b3b2968bd2a1.1920x1080.jpg?t=1790691364

[1153410-04]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1153410/f24971a878cfd4f337d55a6e5608e52bafcc2198/ss_f24971a878cfd4f337d55a6e5608e52bafcc2198.1920x1080.jpg?t=1795510428
[1114150-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1114150/ss_aeca664e5f2ca98825effbdeb2fc8e7b54309f7b.1920x1080.jpg?t=1797509763
