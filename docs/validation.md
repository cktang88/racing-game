# Turbolido review log

These findings come from agent reviews, close-ups, code inspection and repeatable tests. The comparison images and technical sources are listed in the [reference notes](references.md), [source index](reference-urls.json) and [car studies](car-references.md). No external playtest panel was involved.

## Visual checks

The following are real Three.js renders with the in-game HUD, captured at specific simulation ticks by `npm run test:webgpu`. The harness selects the Riviera door sticker, advances the state between stills and lets Chromium composite the interface. The screenshots show composition and legibility. They cannot measure input lag or motion smoothness.

| Original criticism | Comparison | Change and evidence |
| --- | --- | --- |
| The first collectible covered a driver and a turn sign. It occupied about 220 px of a 900 px frame. | Motorfest's daylight arch keeps the road visible above the roof. | Projected pickup size is limited as it approaches. The three choices are visible in the [first sprint](sprint.png). The [second bend sample](turn.png) holds a Turbo while passing a Bolt and a Mine. Rival labels defer to nearby pickups. |
| Posts ran through chevron faces and a rival name crossed the player's lamps during an airborne pass. | Horizon Chase Turbo's repeated intact arrows make direction clear even when the road disappears. | Supports now stop at the sign base. The projected bounds of the local car suppress overlapping labels. At [tick 1000](jump.png) the car clears a rival at 3.28 m above the road and both lamp strips are readable. |
| The original shell and sidewall read like a single slab. | The 296 GTB and Revuelto photo studies separate the shoulder, door channel and belt line. | [Showroom](showcase.png) shows rolled arches, a recessed side duct, wheel hardware, separate rear fascia and shaped diffuser. The engine is also visible from above in the chase view. |
| Worn pavement, exhaust falloff and village roof shapes were weak. | The low rear shots from Asphalt Legends and Hot Pursuit show contrast at the tyre and a soft halo outside the plume. | A scanned asphalt material, layered wheel wear, cyan exhaust light pools, awnings and terraces add depth. Close inspection still shows pointed jet tips and repeated palm shapes. |
| Bringing the chase camera closer would hide passing lanes. | Motorfest's hero car spans about 31% of the reference width. Horizon Chase Turbo's spans roughly 26%. | Turbolido kept a wider view around 23–25% in the 1440 × 900 review. Speed, aspect ratio and boost adjust the field of view. |

![Overtaking on the third ramp](jump.png)

## Handling and balance

- **Could a minimal-input driver stay close?** In 45 deterministic comparisons, a driver with occasional steering, boost and item use finished third or fourth against bots, spending 97–100% of the run within 25 m of a rival. The same script finished fifth or sixth against seven mixed input profiles. More disciplined drifting and line choice still improved results. See [all runs](driving-results.tsv) and [method](driving-review.md).
- **Can a player win by holding controls?** One held-input profile won a bot matchup. Repeating the tactic in each starting slot for each power yielded fourth through sixth against seven scripted opponents. Sustained steering into a rail can still cost a large gap. There is no guaranteed placement.
- **Do extra wheels confer extra grip?** Cosmetic variants share four suspension load points in the visual model and common grip and collision rules on the server. [Physics research and limits](vehicle-dynamics.md) describe what is simulated.

## Multiplayer and controls

The reviewer forced a disconnect, paired keyboard and touch speed tests and inspected storage errors and short-screen layouts. The first build lost a disconnected guest, left touch drivers 1.5 m/s below keyboard push speed, and could stop on malformed saved data.

- The server now holds a disconnected seat for 12 seconds, hands control to AI, transfers hosting, rotates resume tokens and expires stale inputs after 1.5 seconds.
- Touch uses full throttle unless braking. A held control is periodically refreshed. Lobby actions can scroll and the start button stays reachable. Saved preferences fall back to memory on storage errors.
- A two-client Chromium run joined a room using its code, checked the guest's custom trike on both grids, used simultaneous touch steering and boost, dropped and restored the guest, compared results, returned to the lobby and transferred hosting. The clients were on the same machine. Physical phone input and remote packet loss still need field testing.

## Graphics, audio and performance

- The lighting check exercised WebGPU at high, medium and direct rendering settings, including GTAO fallback, portrait resize and rebuilding the field. The WebGL client rendered the two-player browser run. Headless Chromium used software GPU drivers. The [graphics guide](gpu.md) covers the real-time approximations. Device-specific frame rates remain unmeasured.
- The renderer batches scenery by material and region, reuses car geometry, pools particles, adapts drawing resolution and caps outstanding work on software WebGL. The WebGPU module downloads separately. Its approximately 193 kB compressed size still triggers Vite's 500 kB uncompressed chunk warning.
- One local eight-driver test recorded 1,600 consecutive frame intervals with a 50.0 ms mean, 56.6 ms 95th percentile and 63.2 ms 99th percentile. JSON payloads averaged 66.3 kB/s per driver. `npm run test:network` measures one room on loopback. Internet latency, reverse proxy throughput and multi-room capacity are separate measurements.
- The [sound review](audio-review.md) covers loudness, engine discontinuity, effect peaks and cue separation. The engine loop has a crossfade, and race music plays at a lower gain than menu music. A listening test on real phone speakers is still outstanding.
- The production build and 33 automated tests passed. A non-root Docker run served the app, panorama, road map and music. Building inside the Cloud environment used its proxy CA as a temporary build secret for npm.

### Timing under load

A later run showed a 442.6 ms 99th percentile. The harness included eight extra arrivals when the server caught up. It now freezes each client's sample at 200 intervals and reports maximum event loop delay as well. Two repeat runs gave the following results.

| Check | Mean | p95 | p99 | Longest gap | Max event loop delay | Missing snapshots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| First | 50.0 ms | 56.7 ms | 58.1 ms | 59.6 ms | 24.0 ms | 0 |
| Second | 50.0 ms | 58.1 ms | 92.3 ms | 118.1 ms | 113.4 ms | 0 |

The original long stall was intermittent and its cause remains unconfirmed. Both clients and server in this benchmark share a Node process. An event loop stall delays both. Local prediction is capped at 100 ms of snapshot age, so a long pause can be visible. Profile the intended host under realistic concurrent load before sizing a public deployment.
