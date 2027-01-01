# Turbolido

**1–8 drivers · Eight cars · Six circuits · 1–4 laps · Three.js**

[![Three stunt planes cross the high bridge at sunset on Spire Pass](docs/racing/field/spire-flight.webp)](#a-lap-in-pictures)

[Watch all six circuits in 32 seconds](docs/racing/field/ride.mp4) · [Find a scene by timestamp](docs/course-action.md#eight-passes-in-32-seconds) · [Browse the garage](#pick-a-car) · [See 19 more liveries together](docs/racing/garage/lineup.webp)

Jump the pack above the coast, thread a six-wheeler through a canyon or drift through Nami’s lantern market after rain. Pick your car, fit one of **12 driver powers** and race seven rivals alone or with friends. The same 60 Hz simulation runs the solo championship and the multiplayer server.

**[Optimization guide](docs/optimization-guide.md)** · [Drive](#drive) · [Circuits](#circuits) · [Photos](#a-lap-in-pictures) · [Garage](#pick-a-car) · [Offline](#offline-edition) · [Host a room](#race-with-friends) · [Driver’s guide](docs/driving.md) · [Stone, glass and tyre effects](docs/stone-review.md) · [Bot races](docs/bots.md)

**The flypast waits for you.** Take the Spire bridge seven seconds behind a friend and you’ll still catch the planes crossing your bonnet. Your approach sets off the [trackside events](docs/course-action.md) and their stereo sound on your own device. Another driver can’t set them off for you or hear yours. Once the action starts, it keeps moving even if you brake. The debris is harmless. Choose **Settings → Motion → Reduced** for a quieter lap.

**Catch the details in Replay.** On the results screen choose **Replay → Trackside** or press **T** to jump between the gold diamonds. Choose **Lance strike** or **Return tilt** in Bellfort to watch either joust from the rail. Press **R** twice for half speed. [Watch the joust](docs/bellfort-joust.md) · [Find all thirteen scenes](docs/course-action.md#find-a-scene-in-replay)

> ### ⚡ [Optimization guide](docs/optimization-guide.md)
> **Working on the code? Read this first.** Culling, batching, model detail, backgrounds, loading order, adaptive graphics and netcode, plus [the Safari bugs we hit](docs/optimization-guide.md#safari) and what didn't work. Measure your own device at `/benchmark`.

## Run locally

From the project folder with Node.js 22.13 or newer and npm installed, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a quick first drive, choose **Single player → 1 lap sprint** on Costa Lido. Start on **Tour** and race seven rivals in about a minute. **Sprint again** retries the same course. **Next circuit** keeps your car, difficulty and race length.

Choose **Full race** for two to four laps or **World series** to score points across all six circuits. Series progress saves between rounds. Sprints have a separate personal best and leave your full-race and best-lap times intact.

### While the circuit loads

Pick a circuit, change your car or open a race as soon as the menu appears. The progress bar names the current task. During [shader preparation](docs/grid-warmup.md), it shows elapsed time and a completed count when the graphics driver supplies one. For other work it estimates the time left once it has enough measurements. A [small set of starter images](docs/performance.md#first-images-and-reflections) lets the circuit appear while the sharper textures and reflections arrive. If a game file fails to load, choose **Try again** to reopen the same page.

If a solo race takes a while to draw its first picture on the CPU, the countdown can start at **5**. The game uses **5** and **4** to finish preparing the cars and scenery. **4** can hold a little longer on a slow machine. You still get the full **3, 2, 1** before **GO!** and the race clock stays stopped until launch. You can pause and open **Settings** while the circuit loads. Choose **Resume** when you’re ready.

On a slower laptop, start with **Settings → Graphics → Adaptive**. The 3D picture keeps at least as many pixels as 1280 × 720, or the full window if it has fewer pixels. On larger displays the game can upscale the scene. The controls, driver names and speedometer stay sharp. Choose **Performance** to target 720p. Turn on **Show stats** to see your FPS and whether you have WebGPU or WebGL. Open `/benchmark` on the game's address to measure your computer. If a solo frame stalls, the race slows down so you can still react to the next turn. Online races stay on the server clock. If the countdown starts before your first picture appears, you can still hold **Gas** through the start. The meter shows **GO!** and then **Race live**. [Compare frame times and pixel writes on all six tracks](docs/performance.md#performance-mode-across-six-circuits).

To compare settings on your machine, drive for a few seconds after **GO**, then open **Pause → Settings**. **Last drive** shows the most recent two-second sample of new race frames and the graphics preset used. Try another preset and resume to collect a new sample. Loading, pauses and time in a hidden tab don’t count.

If the renderer is still starting, the panel shows **Starting graphics…**. Once ready, it reports WebGL 2 or WebGPU. A **Software** label means the CPU is drawing the scene. [See how long four courses took to load](docs/performance.md#time-to-the-first-countdown).

**Updating an older copy**

Open Settings to see the eight-character build ID. For a Git checkout, stop the server, run `git pull --ff-only origin main` and `npm ci`, then restart with `npm run dev` or `npm start` and reload the tab. The latter checks the built client against the source and rebuilds it if needed. A downloaded HTML file or server ZIP stays at the build it was packaged with. Replace it to update. Use the helmet menu to [export a save](docs/driving.md#save-and-resume) before switching copies.

For a private race, choose **Multiplayer → Create room** and share the five-character code with friends on the [same server](#race-with-friends). Choose **Edit car** to change your model, power, paint or parts without leaving the room. Changes sync as you edit. Select **Back to room** to return to the grid. Before starting, the host can switch **Bots** off beside the room code to race with just the invited players, or select any bot in the driver list to step its level through Tour, Sport, Pro and Legend. Each bot keeps its own level. The choice carries over to rematches. The lobby shows everyone's ping to the server. **Quick race** waits up to five seconds and fills open seats with bots.

After a multiplayer race, the host can bring the group back to the **Rematch lobby** and select **Change circuit**. Everyone keeps their seat and car. This also works after Quick race. The next race waits for the host to start it.

## Drive

| Action | Keyboard | Controller |
| --- | --- | --- |
| Steer | A / D or ← / → | Left stick or D-pad |
| Hold to accelerate | W or ↑ | RT |
| Brake | S or ↓ | LT |
| Drift | Space | X |
| Boost | Shift | A |
| Use pickup | E or Enter | B or a bumper |
| Use Shiftgate if equipped | Q | Y |
| Pause solo or open race menu | Esc | Start |

**Learn the controls.** Choose **Single player → Drift tutorial**. Time slows at the turn and waits for your input. The lesson uses your car, with no rivals or race results. The percentage shows how much stored boost you have left. The seconds show the free burst you can earn from a drift.

[![Drift school highlights the controls to release as the road straightens](docs/racing/tutorial/release.jpg)](docs/mobile-controls.md#drift-tutorial)

On a [touchscreen](docs/mobile-controls.md), follow **Drag to steer** as the lights count down. Start anywhere on the left half and drag sideways. Move farther for a tighter turn and lift to straighten. Hold **Gas** on the right. Slide to **Drift** or **Boost** without lifting to keep accelerating. Slide back to **Gas** to release, across to **Brake** to slow down, or lift to coast. A tap or key press enables sound. In **Settings**, you can change keys or pair drift and boost on one button.

**Pause a solo race.** Press Esc or tap Pause. Closing Settings or How to race brings you back to Pause. Choose **Resume** for a two-second countdown, or press a driving control to move right away.

**Drift.** At 60 km/h or faster, release the brake and hold Space, X or Drift while steering into a bend. Watch the center gauge for the free boost time you can earn by releasing Drift or straightening. If you hit the edge without drifting, look for a reminder with your current control before the next bend. Cyan sparks turn amber as you charge. At **Max drift** the two rear tyres throw a shifting rainbow of sparks. The separate **Boost ready** light comes on at 15% stored boost when manual boost is available.

**Blue boost strips.** Stay on the cyan arrows with Gas or Boost held. The meter under your speed builds as you drive. A clean run on a long strip earns up to **+40 km/h and 3 seconds of free boost**, but never past your Turbo speed. [See how partial runs score](docs/driving.md#work-through-the-pack).

**Tight turns.** Read the [60 m and 30 m boards](docs/roadside.md) as **LX → XXX** in Rome and **60 → 30** in Nami. On the trails, coast and in Bellfort, two marks give way to a single mark on red. Amber shows the bend direction. When the red brake cue appears, tap the brake before turning in, settle into a drift, then boost on exit. Carrying too much speed overloads the front tyres and pushes the car wide. The Falco needs earlier braking than the Brina.

**Going wide.** [Rough shoulders](docs/shoulders.md) open up around bends. Mudlark keeps grip and earns boost on a clean exit. Look for **Bank**, **Sand**, **Fence**, **Rocks**, **Ramp** or **Wall** when contact costs speed. If you keep rubbing, follow **Steer left** or **Steer right** to pull clear and regain speed.

**First overtake.** Catch the cyan strip on the right. At the first row, steer left for Bolt, centre for Shield or right for Mine. Bolt shows its tracking range until it can name a target. Take the yellow ramp over the mud. Tuck in behind another car to build charge, then pull alongside and spend it. Release a charged drift for a free burst.

[See how to hold a lead](docs/race-pace.md) · [Learn the pickups](docs/pickup-review.md) · [Watch a pass from either car](docs/driving.md#watch-the-pass) · [Transfer a save](docs/driving.md#save-and-resume)

## Circuits

Open the [circuit picker](docs/driving.md#choose-a-circuit) from the home screen or **Single player** to compare lap distances, ramps, shortcuts and your best times.

[Read the turn boards and spot the shortcuts](docs/roadside.md) · [See all six tracks in action](docs/course-action.md) · [Roman procession close-ups](docs/roman-procession.md) · [Sun shadows on the road](docs/performance.md#car-shadows-at-reduced-resolution)

[Compare scenery close-ups and photo studies](docs/close-ups.md) · [Chase camera gallery](docs/chase-review.md) · [Via Imperia balance retest](docs/delta-balance.md)

| Circuit | Full race × lap length | Ramps | Boost strips | Shortcuts in race order |
| --- | ---: | ---: | ---: | --- |
| [Costa Lido](docs/lido.md) | 4 × 2.79 km | 8 | 10 | ← Tideway · ← Marina Cut · Castello → |
| [Caldera Run](docs/caldera.md) | 4 × 2.91 km | 10 | 13 | Red Vein Mine → · ← Eagle Ridge · Firebreak → |
| [Nami Crossing](docs/nami.md) | 4 × 2.94 km | 8 | 14 | Container Row → · ← Skyway · ← Slipway |
| [Spire Pass](docs/circuit-studies.md#spire-pass) | 3 × 4.215 km | 12 | 18 | Fir Hollow → · Raptor → · ← Ice Chute |
| [Via Imperia](docs/via-imperia.md) | 2 × 6.110 km | 17 | 27 | ← Lion Gate · Cistern → · Appian Way → |
| [Bellfort Vale](docs/bellfort.md) | 3 × 4.070 km | 13 | 19 | Guild Row → · Millrace → · Belfry → |

### A lap in pictures

These shots come from the game’s chase camera. Open any one for a larger view.

| Spire Pass | Via Imperia |
| :--- | :--- |
| [![Monarch butterflies catch shafts of sunlight over the redwood trail](docs/racing/field/spire-grove.webp)](docs/racing/field/spire-grove.webp) | [![Water arches between the bronze dolphins on Via Imperia’s aqueduct](docs/racing/field/imperial-fountain.webp)](docs/racing/field/imperial-fountain.webp) |
| Gravel rattles under the tyres. Look for roots and flared trunks at the verge, and patches of sunlight across the ruts in Fir Hollow. Beyond the redwoods, three aircraft cross the bridge. | Watch for [marching legionaries](docs/roman-procession.md) on the inside of four bends. Look for the [spectators](docs/gallery-crowd.md) at the Circus, bronze dolphins on the aqueduct and rose petals on the home straight. |
| **Bellfort Vale** | **Nami Crossing** |
| [![Doves fly under the stained glass and vaulted roof of the abbey](docs/racing/field/abbey-flight.webp)](docs/racing/field/abbey-flight.webp) | [![Two fireworks open above the wet road and illuminated bridge at Nami](docs/racing/field/nami-shells.webp)](docs/racing/field/nami-shells.webp) |
| Pass the trebuchets as [the castle walls fall](docs/racing/field/siege.mp4). Look right for [two jousts](docs/bellfort-joust.md) at the orchard and market bends, around 2.9 and 3.3 km. The abbey bells and doves follow. | Follow the fireworks from the starting bridge to the harbour. Seven bursts fire from three banks along the next span. Ease off and the far racks wait for you. At the steelworks, sparks skip across wet pavement. |
| **Costa Lido** | **Caldera Run** |
| [![A yellow flying boat drops two streams of water over the bay, just above the car](docs/racing/field/lido-marea.webp)](docs/racing/field/lido-marea.webp) | [![Lava erupts beside the level steel arch at the rim during a boost](docs/racing/field/caldera-rim.webp)](docs/racing/field/caldera-rim.webp) |
| Take the jump at Marina Cut as [Marea 7](docs/lido.md#marea-7-over-the-marina-cut) lifts off the bay. Watch for the water pouring out of the hull and listen for the propellers crossing overhead. | Follow the first rumble toward the [red arch](docs/caldera.md#crossing-the-rim). Six vents erupt in two waves on the right. The second follows you around the bend. |
| [![A turquoise breaker spills over the seawall beside the waterfront houses](docs/racing/field/lido-crest.webp)](docs/racing/field/lido-crest.webp) | [![Steam escapes from the two valves beside the cooling towers](docs/racing/field/caldera-vent.webp)](docs/racing/field/caldera-vent.webp) |
| Hug the seawall as a breaker curls over it. Follow the foam down to the beach and kick up sand. Look for paired tyre grooves in the damp strip. A second swell hits the return leg. | Two blasts throw sandstone into the canyon. Around the cooling towers, follow the steam main to two valves that open a beat apart. |

<details>
<summary>More race photos and driving tips</summary>

| Bellfort’s timber houses | Via Imperia’s market |
| :---: | :---: |
| [![Timber fronts, projecting upper floors and shaded stalls in Bellfort](docs/racing/field/bellfort-houses.webp)](docs/bellfort.md) | [![Awnings and open shops beneath the Roman aqueduct](docs/racing/field/imperial-shops.webp)](docs/via-imperia.md#the-shop-streets) |
| **Costa Lido** | **Caldera Run** |
| [![Paving at the turn above Marina Cut](docs/racing/field/lido-terrace.webp)](docs/lido.md) | [![Cracked salt under the wheels on the climb out of the flats](docs/racing/field/caldera-salt.webp)](docs/caldera.md) |

| Via Imperia · Inside the bend | Bellfort Vale · Return tilt |
| --- | --- |
| [![Two files of legionaries approach beneath crimson standards](docs/racing/field/rome-march.webp)](docs/roman-procession.md) | [![Lances splinter above the divider in front of the abbey](docs/racing/field/joust-strike.webp)](docs/bellfort-joust.md) |

[Watch the strike in slow motion](docs/racing/field/joust.mp4) (5 s, silent) or [see both charges from the car](docs/bellfort-joust.md). Your approach sets the timing. Even in a full room, the horses, the crack of the lances and the cheers wait for you.

[![Bellfort Vale, inside the gatehouse](public/circuits/vale.webp)](docs/bellfort.md)

**Bellfort Vale** climbs through a fortified market town in southern France. Drive under a volley as the [castle walls break apart](docs/racing/field/siege.mp4), then race through a vaulted abbey. Pass the first wagon on the left and the last one on the right. [Track guide and chase footage](docs/bellfort.md) · [Six-circuit visual review](docs/visual-critique.md)

| Spire Pass | Via Imperia |
| :---: | :---: |
| [![Three planes crossing Spire Pass’s cable-stayed bridge at sunset](public/circuits/spire.webp)](docs/spire-detail.md#high-crossing-1954-m) | ![Via Imperia inside the Circus Maximus](public/circuits/delta.webp) |
| Climb through redwoods onto the sunset coast, then slide through 450 m of loose dirt. | Pass the legionaries below Augustus, launch from the aqueduct and finish under falling rose petals in the Circus Maximus. |

| Caldera Run | Nami Crossing |
| :---: | :---: |
| [![The car leaves the Caldera viaduct beside an eruption](docs/racing/field/caldera-exit.webp)](docs/racing/field/caldera-exit.webp) | [![The Sirena R passes a rival on wet asphalt under the market lanterns](docs/racing/market.webp)](docs/racing/market.webp) |
| With **Skyhook**, straighten the car before landing to extend the free boost. | With **Flow**, hold a slide until **Max drift** for up to 2.44 seconds of boost. |

</details>

[Compare the road surfaces at 2×](docs/validation.md#asphalt-under-a-moving-car) · [Asphalt photographs and lighting studies](docs/pavement-sources.md)

## Pick a car

Open **Garage → Model → Race builds** for 20 editable cars. The first four take you from a silver GT with one red shoulder to a touring car with lettering across both doors. These photos came from **Inspect → Save photo**.

| GT offset · Sirena R | Track spec · Falco S |
| --- | --- |
| [![Silver Sirena with a stepped red stripe and red splitter](docs/racing/garage/offset.webp)](docs/racing/garage/offset.webp) | [![Falco with bronze wheels, high wing mounts and fluorescent sidewall graphics](docs/racing/garage/track.webp)](docs/racing/garage/track.webp) |
| **Sprint 4 · Vespro GT** | **Lido Sport · Corsa T24** |
| [![White number four GT with a red tail and a black sill wedge](docs/racing/garage/sprint.webp)](docs/racing/garage/sprint.webp) | [![Red touring graphics and white lettering on a charcoal Corsa](docs/racing/garage/sport.webp)](docs/racing/garage/sport.webp) |

**Keep your car and borrow the colours.** Choose a design in **Livery** and select **Match** to apply its body paint, vinyl tint and wheel colour. Try **Cup 24** for a matching roof and door number, **Rosa Sport** for the white stencil or **Papaya** for orange over carbon. Pick **Sticker → Factory** for the team number where available. **Undo** reverses one edit or an entire build.

[Browse 19 more racing liveries](docs/racing-graphics.md#nineteen-more-racing-liveries) · [Compare all 28 in chase view](docs/racing/garage/chase.webp) · [See the photo references](docs/car-references.md#racing-families) · [Compare the cars over 384 races](docs/race-pace.md#eight-car-field)

### Eight models

| Model | 0–100 km/h | Top speed | On boost | Boost time | Grip | Factory power |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Vespro GT | 1.50 s | 171 km/h | 236 km/h | 3.66 s | 103% | Pack Leader |
| Falco S | 3.00 s | 208 km/h | 266 km/h | 3.06 s | 93% | Pursuit |
| Sirena R | 2.40 s | 158 km/h | 239 km/h | 4.08 s | 115% | Flow |
| Brina RS | 2.10 s | 163 km/h | 219 km/h | 5.16 s | 138% | Tempo |
| Nivale E | 1.80 s | 190 km/h | 257 km/h | 5.72 s | 102% | Live Wire |
| Ruggito 440 | 1.20 s | 184 km/h | 268 km/h | 2.46 s | 92% | Skyhook |
| Corsa T24 | 2.30 s | 177 km/h | 224 km/h | 3.38 s | 124% | Lodestone |
| Aster LM | 2.70 s | 198 km/h | 237 km/h | 4.85 s | 113% | Sentinel |

The Falco S has the highest unboosted top speed. The Ruggito 440 launches quickest and reaches 268 km/h on manual boost, but empties its tank in 2.46 seconds. Take the Falco into a fast bend under power and it loses up to 22% of its steering. Brake before turn-in or commit to a drift.

These are the garage figures on level pavement. Boost time assumes continuous boost without recharging. **Garage → Model** shows grip, steering response and drift charge beside straight-line performance. Sirena R has 115% grip and leads the field in steering response (92 ms) and drift charge (15.25% boost per second before powers). Select **Compare** for all 12 measurements.

### Build it your way

| Pro Street · Ruggito 440 | Le Mans · Aster LM | Open wheel · Formula |
| --- | --- | --- |
| [![The Ruggito on staggered wheels, with a blower through the bonnet](docs/racing/garage/strip.webp)](docs/racing/garage/strip.webp) | [![A closed cockpit prototype with yellow pods and the number 88](docs/racing/garage/stint.webp)](docs/racing/garage/stint.webp) | [![Single-seater with exposed suspension and front wing](docs/racing/garage/formula.webp)](docs/racing/garage/formula.webp) |

Choose from seven chassis. **Circuit** adds a splitter, skirts and a diffuser. **Formula** puts the driver in an open cockpit. **Hover** replaces the wheels with four horizontal lift fans. You can also pick Street, Trike, Six wheels or Raised. The model sets the handling.

The [garage](docs/garage-studies.md#in-the-garage) offers 16 wheel or fan designs, 12 aero options, four finishes, 28 racing liveries plus Stock and 41 stickers. Select **Tail** to inspect the wing and driver plate. Keep up to four personal builds in **Saved**. The [seven solo rivals](docs/rivals.md) each have their own livery and number.

**Change the strategy.** Select **Driver power** to put any power on any model. Pack Leader rewards staying within 10 m of a rival. Tempo pays for four clean seconds. With Shiftgate, line up within 30 m behind the next driver, press Q and track them for 0.8 seconds to trade places. They can dodge, jump or shield. The final 60 m are protected. [Read about powers and counterplay](docs/driving.md#pick-a-car).

## Offline edition

Open `Turbolido.html` in a recent desktop browser. The file bundles the single-player game, including the series, garage, rivals, all six circuits, music and instant replays. No connection is needed. Keep the file at the same path and use the same browser profile to retain cars, records and championship progress. Some browsers restrict saves for local files. Multiplayer is in the server edition below.

To build the offline file from source, run `npm ci` and `npm run build:solo`. The file appears under `artifacts/portable/Turbolido.html`. `npm run test:portable` checks the file in a disconnected browser with just the initial document served from memory. On a desktop that permits local navigation, add `-- --file` to check opening it directly.

## Multiplayer package

Unzip `Turbolido-server.zip` and run `node server/index.js` inside its Turbolido folder. Use Node.js 22.13 or newer. The ZIP contains the production client, server and required dependency. Open [localhost](http://localhost:3000) on this computer, or follow [Race with friends](#race-with-friends) below. For local-only access run `node server/index.js --local`.

To build the ZIP from source run `npm ci` and `npm run build:server`. The result is `artifacts/release-server/Turbolido-server.zip`. `npm run test:package` extracts the ZIP in a temporary folder, serves the game, and starts two connected players on an eight-car grid.

## Production build

Stop the development server before starting the production server on the same port.

```sh
npm run build
npm start
```

Or run the service in Docker.

```sh
docker build -t turbolido .
docker run --rm -p 3000:3000 turbolido
```

### Deploy on Fly.io

**[Play on Fly.io](https://racing-game.fly.dev/)** · [Check server health](https://racing-game.fly.dev/healthz)

The existing Fly app is `racing-game` in Ashburn, Virginia (`iad`). To update it, install [flyctl](https://fly.io/docs/flyctl/install/) and run these commands from the repo root between races.

```sh
fly auth login
fly deploy --ha=false
fly status
curl -fsS https://racing-game.fly.dev/healthz
```

Expect `ok` and one running Machine during play. Fly handles HTTPS and WebSockets. Keep **one Machine** so every room code reaches the same server. Restarting clears live rooms. The Machine can stop when idle and starts on the next request, so the first visit may take a few extra seconds.

For a separate deployment, choose a unique app name, set it in [fly.toml](fly.toml) and run `fly apps create YOUR_APP_NAME` once before deploying. Use that name in the URL. If Fly regenerates the config, keep `http_service.internal_port` and `env.PORT` aligned at `3000`. A generated port of `8080` will send health checks and players to the wrong port.

### Race with friends

The server listens on `0.0.0.0` and reads `PORT`, defaulting to `3000`. Other devices on the same network can open `http://<host-LAN-address>:3000` when the firewall allows it. Open this address on the host too so that copied invites work on the other devices.

For internet play, run one Node process behind HTTPS with WebSocket upgrades enabled at `/race`. Serve the app at the site root. All players in a room need to reach that same process. A static file host alone cannot run the simulation. Rooms, reconnect tokens and results live in memory and expire on restart. Codes are intended for casual groups. There are no accounts or persistent rankings.

## How it works

- [Room server](server/rooms.js) runs the race at 60 Hz and sends authoritative snapshots at 20 Hz. The browser predicts its driver's motion and smooths corrections. A dropped connection gives a bot the controls and reserves the seat for 12 seconds from detection. Keep the tab open for automatic recovery. Reloading discards the token.
- [Shared simulation](shared/sim.js) handles drafting, collisions, fixed pickup lanes, projectiles, jumps and placement. [Vehicle dynamics](docs/vehicle-dynamics.md) explains tyre slip, the road-following model, load transfer and the visible springs and wheels.
- [Renderer](docs/gpu.md) automatically selects WebGPU on capable desktops. Try `/?gpu=1` on HTTPS or localhost to request WebGPU, or `/?gpu=0` for WebGL 2. Resolution and lighting cost adapt to the device. A hardware-accelerated browser is recommended.
- On compatible browsers a [render worker](client/render-worker.js) draws the track while the page handles input, instruments and audio. Try `/?thread=0` to compare with local rendering. The offline edition uses the local renderer.
- [Audio](docs/audio-review.md) combines original music, a pitched engine loop, shifting harmonics, wind, tyres, pickups and contact sounds.

## Verification

[Development TODOs and work in progress](docs/TODO.md) · [Renderer measurements](docs/performance.md)

| Command | Coverage |
| --- | --- |
| `npm test` | Simulation, vehicle dynamics and live WebSocket tests |
| `node scripts/skill-check.mjs` | [720 races across four grid sizes](docs/race-pace.md) comparing skill levels with and without catch-up assistance |
| `node scripts/lane-probe.mjs` | [78,350 attempts](docs/lane-probes.md) across ramps, joins and linked rewards |
| `npm run test:loading` | Select a car and change the sound during a delayed download, finish the grid behind Settings, resume and test the fallback renderer |
| `npm run perf` | Reproducible [frame timings](docs/performance.md) with an eight-car field on six circuits |
| `OVERDRAW=1 SHOTS=/tmp/frames QUALITY=speed npm run perf -- spire` | [Pixel-write map](docs/performance.md#counting-writes-per-scene-pixel) and a normal screenshot at the same point on Spire Pass |
| `QUALITY=speed FRAMES=32 npm run perf:race` | [Live race timings](docs/performance.md#measuring-the-start-of-a-live-race) against seven rivals after `npm run build` |
| `npm run test:portable` | Embedded solo build, startup, garage, powers, circuits, drive and pause without network access |
| `npm run test:garage` | Edit, inspect, photograph and reload cars on a running server, including phone controls and blocked storage |
| `node scripts/garage-start.mjs` | Time the first controls and finished car separately. Check direct garage entry downloads only model previews from the parts catalogue |
| `node scripts/garage-album.mjs sport rosa` | Save workshop photos and the two garage screens from a production build in `artifacts/garage-album` |
| `npm run test:keyboard` | Keyboard editing, conflicts, saved bindings, solo controls and multiplayer inputs over loopback |
| `node scripts/manual-start.mjs` | Idle launch, acceleration and coast to rest on keyboard and touch |
| `npm run test:network` | Eight loopback drivers, frame intervals, missing snapshots and bandwidth |
| `npm run test:browser` | Two clients on a running server, garage, touch, disconnect, results and rematch |
| `npm run test:saves` | Download and reload a series on a running server, including denied browser storage. Add `-- --portable` after building solo to transfer into the offline edition. |
| `npm run test:rematch` | Miss both lobbies in three races, recover steering and music, verify only the unassisted win counts |
| `npm run test:progress` | Interrupted finishes, concurrent records, garage edits and exporting a conflicting championship |
| `npm run test:finish` | End-of-race camera and replay on the production build, a real socket reconnect and rematch |
| `npm run test:replay` | Four-lap solo replay, touch and controller controls, four screen sizes and unchanged championship scoring |
| `npm run test:webgpu` | Headless Chromium render checks with SwiftShader, including lighting tiers and a portrait resize |
| `node scripts/rival-plans.mjs --full` | Try every power on every car over eight Tour rematches without steering |
| `node docs/mixed-grid.mjs --summary` | Compare two driving styles with six bots. Set `GRID=8` for eight scripted drivers. |

The browser scripts use `/usr/bin/chromium` by default. Set `CHROMIUM` to override it. Set `RACE_URL` for a different local server in the multiplayer test. The WebGPU check starts its own Vite process. Set `AO=1` to exercise its GTAO fallback. Captures go under `artifacts/`.

Inspect [the gatehouse and trees at chase-camera resolution](docs/field-judge.md) and [the renderer studies behind them](docs/foliage-research.md).

Compare [before and after frames from all six circuits](docs/photo-review.md) with the [lighting](docs/lighting-photo-study.md) and [road surface](docs/surface-photo-study.md) references.

Read the [adversarial review](docs/validation.md), [driving results](docs/driving-review.md), [mixed-skill racing study](docs/mixed-grid.md), [game and shader references](docs/references.md) and [vehicle design studies](docs/car-references.md).

## Credits

The course, vehicles, instrument graphics and liveries were built for Turbolido. The [coastal panorama](docs/lido.md) combines our harbour, island height field and a CC0 sky by Greg Zaal and Jarod Guest. The Sound plugin generated the engine recording and [seven original instrumentals](docs/audio-review.md). The garage plays *Lido Days*. Costa Lido pairs *Sunbreak* with *Spumante*, Caldera pairs *Cinder* with *Heatline* and Nami pairs *Nightshift* with *Afterimage*. The other three circuits use Creative Commons music. Spire Pass plays *900 Turbo* and *Attack of the Aguaviva* by the surf band [Blue Wave Theory](https://ccmixter.org/people/Blue_Wave_Theory) (CC BY 3.0). Bellfort Vale plays *Fiddles McGinty* by [Kevin MacLeod](https://incompetech.com) (CC BY 4.0) and *Enchanted Festival* by [Matthew Pablo](https://opengameart.org/content/enchanted-festival) (CC BY 3.0). Via Imperia plays *Blackmoor Colossus* by [Matthew Pablo](https://opengameart.org/content/colossal-boss-battle-theme) (CC BY 3.0) and *Future Gladiator* by Kevin MacLeod (CC BY 4.0). [Road maps](docs/pavement.md) use credited CC0 scans from Poly Haven. The client uses Three.js and Barlow / Barlow Condensed. [Third-party notices](public/third-party.txt).
