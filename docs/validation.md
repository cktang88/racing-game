# Turbolido review log

These findings come from agent reviews, close-ups, code inspection and repeatable tests. The comparison images and technical sources are listed in the [reference notes](references.md), [source index](reference-urls.json) and [car studies](car-references.md). No external playtest panel was involved.

## Asphalt under a moving car

Both columns use the same circuit positions, lighting and camera. The left column shows the earlier material. The right shows the updated surface, including its response to light. Each sample takes 320 × 148 pixels from a 920 × 518 WebGL frame and enlarges them 2× without smoothing. These are diagnostic camera captures with the HUD hidden. See [the race views](../README.md#circuits) to judge the same surfaces from the driver’s perspective.

![Coastal lane paint and the Caldera wheel track before and after the asphalt pass](racing/daylight.webp)

- **Costa Lido at 108 m, top.** At 198 km/h the original lane paint stretched into a white stripe on a smooth base. The new line has a chipped edge and the exposed stones still catch the sky. The bright left side and cool shadow share a continuous road texture.
- **Caldera at 1,425 m, bottom.** Look beneath the shadow of the rear corner. Fine grit, repairs and a smoother tyre path break up the broad red wash. The similar marks that repeated every few car lengths came from one strong feature in the source scan.

![Nami reflected lights, exposed grit and recessed fixings before and after the surface pass](racing/after-rain.webp)

- **Nami at 545 m, top.** The bright reflection on the avenue previously covered most of the road. The bands now follow the water, with a darker path through the reflection. The car is moving at 198 km/h.
- **Nami at 522 m, middle.** A stationary close-up shows the change in scale. Dark flecks are aggregate exposed through the film. Light strips come from the harbour lamps. The asphalt itself emits no light.
- **Nami at 2,378 m, bottom.** In another stationary view, the reflection runs over metal plates. Look for the circular fasteners near the upper third and where the highlight stops at the seams.

[Road photographs and rendering studies](pavement-sources.md) · [Materials and bake recipes](pavement.md) · [Shader timings](performance.md#december-28--1700-utc--road-surfaces)

## Earlier visual checks

These are earlier Three.js renders with the in-game HUD, captured at specific simulation ticks by `npm run test:webgpu`. The harness selected the Riviera door sticker, advanced the state between stills and let Chromium composite the interface. They record the original composition review. The current build uses different car bodies, road surfaces and race displays.

| Original criticism | Comparison | Change and evidence |
| --- | --- | --- |
| The first collectible covered a driver and a turn sign. It occupied about 220 px of a 900 px frame. | Motorfest's daylight arch keeps the road visible above the roof. | Projected pickup size is limited as it approaches. The three choices are visible in the [first sprint](sprint.png). The [second bend sample](turn.png) holds a Turbo while passing a Bolt and a Mine. Rival labels defer to nearby pickups. |
| Posts ran through chevron faces and a rival name crossed the player's lamps during an airborne pass. | Horizon Chase Turbo's repeated intact arrows make direction clear even when the road disappears. | Supports now stop at the sign base. The projected bounds of the local car suppress overlapping labels. At [tick 1000](jump.png) the car clears a rival at 3.28 m above the road and both lamp strips are readable. |
| The original shell and sidewall read like a single slab. | The 296 GTB and Revuelto photo studies separate the shoulder, door channel and belt line. | [Showroom](showcase.png) shows rolled arches, a recessed side duct, wheel hardware, separate rear fascia and shaped diffuser. The engine is also visible from above in the chase view. |
| Worn pavement, exhaust falloff and village roof shapes were weak. | The low rear shots from Asphalt Legends and Hot Pursuit show contrast at the tyre and a soft halo outside the plume. | A scanned asphalt material, layered wheel wear, cyan exhaust light pools, awnings and terraces add depth. Close inspection still shows pointed jet tips and repeated palm shapes. |
| Bringing the chase camera closer would hide passing lanes. | Motorfest's hero car spans about 31% of the reference width. Horizon Chase Turbo's spans roughly 26%. | Turbolido kept a wider view around 23–25% in the 1440 × 900 review. Speed, aspect ratio and boost adjust the field of view. |

![Overtaking on the third ramp](jump.png)

## Handling and balance

- **Can an attentive driver build a lead?** In 810 matched races the median gap between adjacent drivers was 25.84 m. Winners held first continuously for a median of 80.36 s in their longest spell in front. In a separate 192 starts, all 111 drivers who began the last lap more than a second clear won. The [stress run](race-pace.md) found an exception after a collision and a Bolt hit.
- **Can a player win by holding controls?** Zero wins and 161 podiums in [2,088 steering-free Tour races](rivals.md). In the [solo comparison](race-pace.md#difficulty-and-skill), an attentive keyboard script won 45 of 45 on Tour. The driver who targeted pads and ramps won 32 of 45 on Legend. These are scripted inputs. A real driver’s results will vary.
- **Do extra wheels confer extra grip?** Cosmetic variants share four suspension load points in the visual model and common grip and collision rules on the server. [Physics research and limits](vehicle-dynamics.md) describe what is simulated.

## Multiplayer and controls

The reviewer forced a disconnect, paired keyboard and touch speed tests and inspected storage errors and short-screen layouts. The first build lost a disconnected guest, left touch drivers 1.5 m/s below keyboard push speed, and could stop on malformed saved data.

- The server now holds a disconnected seat for 12 seconds, hands control to AI, transfers hosting, rotates resume tokens and expires stale inputs after 1.5 seconds.
- Touch uses full throttle unless braking. A held control is periodically refreshed. Lobby actions can scroll and the start button stays reachable. Saved preferences fall back to memory on storage errors.
- A two-client Chromium run joined a room using its code, checked the guest's custom trike on both grids, used simultaneous touch steering and boost, dropped and restored the guest, compared results, returned to the lobby and transferred hosting. The clients were on the same machine. Physical phone input and remote packet loss still need field testing.

## Graphics, audio and performance

- The lighting check exercised WebGPU at high, medium and direct rendering settings, including GTAO fallback, portrait resize and rebuilding the field. The WebGL client rendered the two-player browser run. Headless Chromium used software GPU drivers. The [graphics guide](gpu.md) covers the real-time approximations. Device-specific frame rates remain unmeasured.
- The renderer batches scenery by material and region, reuses car geometry, pools particles, adapts drawing resolution and caps outstanding work on software WebGL. The WebGPU module downloads separately.
- The [version 2 packet comparison](performance.md#december-28--1300-utc--network-packets-and-road-lights) checked the decoded contents of 7,200 snapshots. Three isolated runs on loopback averaged 50.0 ms between updates and 28.9 kB/s per driver. Use `node scripts/network.mjs --isolated` to keep the clients on a different event loop from the server. See the [network review](network-review.md) for disconnects, jitter and remaining limits.
- The [sound review](audio-review.md) covers loudness, engine discontinuity, effect peaks and cue separation. The engine loop has a crossfade, and race music plays at a lower gain than menu music. A listening test on real phone speakers is still outstanding.
- A non-root Docker run served the app, panorama, road map and music. Building inside the Cloud environment used its proxy CA as a temporary build secret for npm.

### Earlier timing tests under load

A later run showed a 442.6 ms 99th percentile. The harness included eight extra arrivals when the server caught up. It now freezes each client's sample at 200 intervals and reports maximum event loop delay as well. Two repeat runs gave the following results.

| Check | Mean | p95 | p99 | Longest gap | Max event loop delay | Missing snapshots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| First | 50.0 ms | 56.7 ms | 58.1 ms | 59.6 ms | 24.0 ms | 0 |
| Second | 50.0 ms | 58.1 ms | 92.3 ms | 118.1 ms | 113.4 ms | 0 |

The original long stall was intermittent and its cause remains unconfirmed. Both clients and server in this benchmark share a Node process. An event loop stall delays both. Local prediction is capped at 100 ms of snapshot age, so a long pause can be visible. Profile the intended host under realistic concurrent load before sizing a public deployment.
