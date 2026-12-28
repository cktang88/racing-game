# Contact feedback review

## What was hard to read

The chase views in [the visual references](references.md) leave a clear line of sight above the rear wing. That space matters in a pack. In the 390 × 844 mobile race capture, two opponents and the shield already crowd the lower third at 194 km/h. The desktop capture at 189 km/h has bright cyan exhaust behind the player. A yellow flash on the rear wheel could easily disappear in the exhaust. The [jump capture](jump.png) also shows why rubber effects need to stop when the wheels leave the road.

I checked those stills for framing and traced the timing in `client/effects.js`, `client/audio.js` and `shared/sim.js` at `fa25b18`. The earlier rail effect emitted soft vertical dots from a rear wheel, including during the 0.45 s rail cooldown. At 50 m/s a car could travel 22.5 m during that interval. The dots supplied no information about which end struck the rail. Side contact with another car and a hit on an obstacle lacked dedicated audiovisual cues. Projectile damage used a central flash and a falling tone.

## Response by contact

| Contact | What the driver should see and hear |
| --- | --- |
| Rub along a rail | A narrow fan of hot streaks on the loaded side. A low grind and high skitter pan toward that side and subside on release. |
| Glance off another car | A brief metallic tick and a few sparks at the touching panels. |
| Hit a bumper or rail hard | A brighter shower, dust and tumbling shards. Car panels buckle in several audible stages. Rails ring longer at a higher pitch. |
| Hit a tyre wall | Black and yellow pieces with a low double thud. |
| Strike a cone, drum or breakaway slat | Pieces match the obstacle finish. The cone skips, the drum resonates and the slat snaps. These contacts produce no metal sparks. |
| Brake, slide or regain grip after a crash | Short dark ribbons follow the back tyres. The trike leaves one broad print, a six-wheeler leaves the rearmost pair, and the hovercraft leaves none. |

Impacts attach to the displayed car on the first visible frame. The effect then moves in world space with a fraction of the car's velocity. Spark streaks follow apparent motion relative to the chase camera. Fragments bounce off a local tangent approximation of the road. Cosmetic debris has no collision response against cars and leaves no permanent dents. Only the strongest queued contact for each visible car in a frame produces a burst. A reset clears the history so the next race can reuse event IDs.

## Tyres at speed

At 263 km/h the car covers 2.44 m in a frame at 30 Hz. Individual clouds emitted together each frame left regularly spaced white dots in the camera. The new [dry trail](../client/tyre-plume.js) follows each rear contact point. Two thin crossed strips spread and rise in the wake. Part of the forward motion carries over, so the smoke hangs in the air as the car leaves. A slide produces denser smoke than braking alone. Loose ground throws up a longer plume of coloured earth alongside the tumbling gravel.

The trail ends at takeoff, a change of route or a discontinuity such as Shiftgate. Already suspended particles fade where they were released. A replay seek clears the history. Reduced motion roughly halves the density. On Nami the same driving inputs throw [water spray](nami.md#rain-and-reflections).

[Tests](../test/tyre-plume.test.js) inspect each wheel layout at 20, 30, 60, 90, 120 and 144 Hz. A 72 m/s slide left a trail between 15 and 22 m long in all cases. One draw holds up to 27 samples for each of 16 wheels. Only the populated part of each buffer uploads.

## Cost and checks

- Two [instanced meshes](https://threejs.org/docs/pages/InstancedMesh.html) cap active sparks at 240 and fragments at 120 across the field. An indexed [buffer geometry](https://threejs.org/docs/pages/BufferGeometry.html) holds 256 tyre segments. Each of these three draws disappears when empty. Dust and brief flashes reuse the existing pools.
- A cold run of the full seven-clip synthesis in Node took about 103 ms here. A short-lived worker now builds those original mono buffers off the main thread. Browsers that block workers generate a missing clip on first use. A [stereo panner](https://developer.mozilla.org/en-US/docs/Web/API/StereoPannerNode) places each hit, with mono fallback. Two [bandpass filters](https://developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode) share a noise source for continuous scraping. Eight one-shot voices can play before a louder contact displaces the quietest one.
- Run `node --test test/impact-effects.test.js`. The tests inspect Three.js transforms, rising and turning tyre tracks, event replay, eight-car saturation, scrape emission at 30/60/120 Hz, material samples at 44.1/48 kHz, buffer transfer, routing, mute-on-stop and voice priority.
- The visual tests inspect geometry in memory. The audio tests inspect isolated PCM and a simulated Web Audio graph. Live GPU frame time, phone speaker clarity and the combined mix's true peak require device checks. See also the [engine and music measurements](audio-review.md).

## Trackside checks

1. With a right-hand rail alongside, point the nose into it and then steer out. Examine the first frame around the front-right wheel, the release frame and the next quarter second. The source should stop immediately on separation, leaving only cooling streaks and the short audio tail.
2. Follow a rival closely and clip its left-rear corner with the right-front bumper. Check both corners for sparks, the other lane for visibility and the sound field for direction. Compare the brief rub with a faster closing impact.
3. Cross a ramp while drifting, land and brake. Inspect the rear tyre patches for disconnected strips across the jump. Repeat in a trike and hovercraft, then restart the race to check for stale debris or sound.
