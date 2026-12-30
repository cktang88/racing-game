# Contact feedback review

## What was hard to read

The chase views in [the visual references](references.md) leave a clear line of sight above the rear wing. That space matters in a pack. In the 390 × 844 mobile race capture, two opponents and the shield already crowd the lower third at 194 km/h. The desktop capture at 189 km/h has bright cyan exhaust behind the player. A yellow flash on the rear wheel could easily disappear in the exhaust. The [jump capture](jump.png) also shows why rubber effects need to stop when the wheels leave the road.

I checked those stills for framing and traced the timing in `client/effects.js`, `client/audio.js` and `shared/sim.js` at `fa25b18`. The earlier rail effect emitted soft vertical dots from a rear wheel, including during the 0.45 s rail cooldown. At 50 m/s a car could travel 22.5 m during that interval. The dots supplied no information about which end struck the rail. Side contact with another car and a hit on an obstacle lacked dedicated audiovisual cues. Projectile damage used a central flash and a falling tone.

## Response by contact

| Contact | What the driver should see and hear |
| --- | --- |
| Push into a dirt bank or beach | Earth clods or fine sand fly from the loaded wheel. The stereo rub is low and muffled. |
| Graze wood or masonry | Splinters flick off a timber fence or ramp. Stone chips bounce off a parapet. The first knock and the ongoing rub follow the material. |
| Rub along a metal rail | A narrow fan of hot streaks on the loaded side. A low grind and high skitter pan toward that side and subside on release. |
| Glance off another car | A brief metallic tick and a few sparks at the touching panels. |
| Hit a bumper or metal rail hard | A brighter shower, dust and tumbling shards. Car panels buckle in several audible stages. Rails ring longer at a higher pitch. |
| Hit a tyre wall | Black and yellow pieces with a low double thud. |
| Strike trackside cargo | Bound straw, a wooden cask, a wicker basket and a hurdle each shed matching fragments. A struck Roman amphora scatters terracotta. |
| Strike a cone, drum or breakaway slat | Pieces match the obstacle finish. The cone skips, the drum resonates and the slat snaps. These contacts produce no metal sparks. |
| Brake, slide or regain grip after a crash | Short dark ribbons follow the back tyres. The trike leaves one broad print, a six-wheeler leaves the rearmost pair, and the hovercraft leaves none. |

Impacts attach to the displayed car on the first visible frame. The effect then moves in world space with a fraction of the car's velocity. Spark streaks follow apparent motion relative to the chase camera. Fragments bounce off a local tangent approximation of the road. Cosmetic debris has no collision response against cars and leaves no permanent dents. Only the strongest queued contact for each visible car in a frame produces a burst. A reset clears the history so the next race can reuse event IDs.

## Roadside contact and drift charge

The [NBC Sports rear view](https://www.nbcsports.com/nascar/news/long-ross-chastain-frenzied-finish-dvides-competitors-joey-logano-denny-hamlin-cole-custer-chase-briscoe) and [Autosport wide view](https://www.autosport.com/nascar/news/chastain-martinsville-wallride-inspired-by-nascar-2005/10393362/) of Ross Chastain’s Martinsville wall ride show a grey cloud close to the outside panel. The [NASCAR finish](https://www.nascar.com/news-media/2022/10/30/nascar-cup-series-2022-playoffs-ross-chastain-martinsville/) shows how little screen space the contact takes up. In [Wreckfest](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/228380/ss_3ac42e37d40867edbbe0825a2f0be715d8e944df.600x338.jpg), dark fragments stand out against pale pavement. [Need for Speed Heat](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222680/ss_6994870577a41882c458cd00d852d8092116c81c.600x338.jpg) leaves room around the tail for controls and race information. These are visual references. All particle artwork is generated locally.

- **Losing speed.** Watch which side kicks up debris. The [road profile](../client/edge-material.js) selects soil, loose rock, sand, timber, dressed stone or metal. Only metal contacts throw a hot shower. Nearby sustained contacts reuse the existing fragment and mist batches. The HUD shows the edge type, then tells you which way to steer after 0.28 seconds.
- **Gaining boost.** A clean drift lights the rear contact patches together. Cyan turns violet, then separates into a moving spectrum near maximum charge. A rail strike extinguishes that driver's drift fan. The centre gauge reports the free burst available.
- **Impact.** The local chase camera pitches briefly even when the guardrail limits lateral movement. In the 16:9 [camera test](../test/chase-camera.test.js) at 45 m/s, the largest vertical displacement is about 1.7% of frame height for a strong rail hit, 1% for a breakaway and 0.46% for a cone. Continuous scrape events never start this movement. Reduced Motion suppresses it.

Compare [Spire Pass](racing/feedback/spire.jpg) with [Nami Crossing](racing/feedback/nami.jpg). Run `PARTICLES=1 TRACK=spire node scripts/spire-tour.mjs` and repeat with `TRACK=nami`. Each sheet uses a fixed chase pose, 20 frames of seeded effects and the WebGL film pass. These isolate the effect without the HUD.

| Redwoods · 555 m | Cove · 790 m |
| --- | --- |
| [![Clods from the left side of Spire Pass](racing/feedback/rail.jpg)](racing/feedback/spire.jpg) | [![Sand kicked up against the raised lip at Costa Lido](racing/field/lido-edge.webp)](racing/field/lido-edge.webp) |

For the beach shot use `PARTICLES=1 TRACK=lido HD=1 node scripts/spire-tour.mjs 790`. On the open trail at 555 m both edges are soft. At 702 m, the right side of the main road and the left side of Fir Hollow share a timber divider. Each car reads the edge on its own side. Replays use the position of the original strike, even if the car has crossed onto another surface by the time the event arrives.

### Particle references

[Three.Quarks 0.18](https://www.npmjs.com/package/three.quarks/v/0.18.0) informed the [anchored stretch](https://unpkg.com/three.quarks@0.18.0/src/shaders/stretched_bb_particle_vert.glsl.ts), [WebGPU nodes](https://unpkg.com/three.quarks@0.18.0/src/webgpu/ParticleNodes.ts) and [performance choices](https://unpkg.com/three.quarks@0.18.0/src/webgpu/PerformanceProfile.ts). The [Unity renderer](https://docs.unity3d.com/6000.0/Documentation/Manual/PartSysRendererModule.html), [trail settings](https://docs.unity3d.com/6000.0/Documentation/Manual/PartSysTrailsModule.html) and [Three.js custom attributes](https://threejs.org/examples/webgl_custom_attributes_points.html) provided additional comparisons. The game uses its own [spark shader](../client/spark-light.js) and fixed pools of 240 sparks and 120 fragments. The projected velocity relative to the chase car sets the streak direction. The hot tip stays at the simulated particle position.

The [Lydden Hill drift](https://commons.wikimedia.org/wiki/File:King_of_Europe_Round_3_Lydden_Hill_2014_%2814356011899%29.jpg) and [Cyprus Rally](https://commons.wikimedia.org/wiki/File:Petter_Solberg_-_2006_Cyprus_Rally.jpg) informed the broken edges of the tyre wake and the separation of dust from falling gravel.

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
