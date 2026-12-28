# Turbolido

A third-person arcade racer for one to eight drivers. Race five laps in about **3–6 minutes**. The last 30 seconds show a countdown. The flag falls at six minutes at the latest, with zero championship points for an unfinished round. Line up an overtake, bank a drift, pick a visible reward or risk a faster route through a fork. Each car has its own handling, and you can change powers without changing cars.

| Circuit | Lap | Ramps | Boost strips | Shortcuts, in race order |
| --- | ---: | ---: | ---: | --- |
| Costa Lido | 2.79 km | 8 | 10 | Tideway, Marina Cut, Castello |
| Caldera Run | 2.91 km | 10 | 13 | Red Vein Mine, Eagle Ridge, Firebreak |
| Nami Crossing | 2.94 km | 8 | 14 | Container Row, Skyway, Slipway |

![A slipstream pass during the opening sprint](docs/sprint.png)

## Drive

**Single player** runs locally against seven rivals. Tour is the starting difficulty. Pick Sport, Pro or Legend for a faster field. Try **Single race** to learn the roads, or start a **World series** to score points over all three circuits. Pause during a solo race or continue a saved series between rounds. Restart for another try against the same rival tactics. Finish the race and return to that circuit for a fresh set of racing lines, fork choices and boost timings.

**Quick race** waits up to five seconds for other drivers. Bots fill the remaining seats. The host can start immediately. **Multiplayer → Create room** opens a private lobby. Click the five-character code to copy an invite, or have friends enter the code on the same server. Invite links prefill the join field. A race already in progress is closed to new drivers.

| Action | Default keyboard |
| --- | --- |
| Steer | A / D or ← / → |
| Push past automatic cruising speed | W or ↑ |
| Brake | S or ↓ |
| Drift into a bend | Hold Space and steer, then release once charged |
| Spend boost | Hold Shift |
| Use the current pickup | E or Enter |
| Activate Shiftgate when equipped | Q, controller Y or tap its badge |
| Leave race prompt | Esc |

In **Settings → Edit race keys**, select an action and press a letter, number, Space or Shift. Press a key twice to swap assignments. Esc cancels a change. Both Shift keys share one action. Arrow keys and Enter remain available. Your layout stays on this device. Garage and replay shortcuts stay the same.

Turn into a bend with **Drift** to recharge. When **Drift charged** appears, straighten for a burst or hold a clean inside line until the sparks turn gold. **Max drift** gives up to 1.35 s of free boost, or 2.43 s with Flow. The number at release shows how much time was added to your current burst. In **Settings → Controls**, choose **Hold both** to pair Boost with Drift on the Boost key, gamepad A or the touch Boost button. **Tap both** keeps them held until the next tap so you can steer and use an item. Braking pauses both commands. Opening the race menu releases them. You can still drift separately without spending charge. Every binding uses the same racing rules.

When you finish an online race early, the camera follows another driver. Use the left and right arrow keys, tap the arrows or press the controller bumpers to switch cars. Your place and time stay on the left. During the last 30 seconds of the room timer, any driver still racing sees a countdown marked **Left**.

Touch controls use full throttle unless braking. Slide one thumb from left to right to change direction while your other thumb holds boost. Sliding onto a pedal keeps the steering input and leaves the pedal alone. The first tap or key press enables sound. Select the speaker to mute. Driver name, paint and garage selections are saved in local browser storage where available.

**Move a save** — Choose the helmet by your name, then **Export save**. In another browser, on another device or in the offline edition, select the helmet on Home or Single player and choose **Load save**. Confirm the driver, car and next round before replacing your progress. This transfers the active build, four garage slots, circuit records, difficulty, titles and series. Pictures, controls, sound and connection details stay on the original device. An amber **!** means the browser could only keep progress in the current tab. Export before closing or reloading it.

**Two tabs** — If you load a different driver or finish competing versions of a series, the older copy stays playable in its tab. Look for the amber **!** and export that copy before leaving. You can reload to pick up the save that reached local storage, or load the exported copy to keep playing that series. A garage slot changed elsewhere shows its updated car before you can replace it.

**Holding a lead** — Accelerate on exits and keep clear of the rail. To catch a car, tuck into its wake to build charge, then change lanes and spend it. A manual burst takes 17% charge to start. A pad or jump gives extra speed while saving your tank. [See the race tests](docs/race-pace.md).

**First lap on Costa Lido** — Move right for the first cyan boost strip. Take Bolt on the left, Shield in the middle or Mine on the right. Line up with the yellow ramp on the right to jump the mud. Save some boost for the exit.

Each lap offers [eight rows of three pickups](docs/pickup-review.md). Choose a Bolt, Mine, Shield, Turbo, Pulse or High Jump by steering through its lane. A successful Shield block also grants boost.

The server sends your official time at the flag. You can leave the room after your finish without losing it. If a substitute has to drive your car during the race, the room keeps your position and the result reads **AI relay**. That heat cannot change your personal records. A connection drop during the countdown or after the line has no effect on a clean record.

## Watch the pass

Choose **Replay** on the results screen. Yellow marks indicate passes, swaps and the flag. Tall white marks show lap changes. Jump to a pass, switch sides and see who used boost, took the shortcut or got hit. The driver's power lights up when active. **Boost** draws from the tank and **Turbo** shows a free burn.

| Action | Keyboard |
| --- | --- |
| Play or pause | Space |
| Previous or next highlight | J / L |
| Switch sides of a pass | V |
| Previous or next car in finish order | A / D |
| Back or forward five seconds | ← / → |
| Step 50 ms | Shift + ← / → |
| Cycle 1×, 2× and 0.5× | R |
| Return to results | Esc |

Once your car crosses the line, the camera holds the finish for 1.75 seconds. It follows the drivers still racing and returns to your chosen driver if you rewind.

Drag the timeline or use the buttons on touchscreens. On a controller, move focus with the D-pad or bumpers, press A to select and B to return. A rematch takes everyone back to the lobby. The browser keeps one race in memory and releases it when you leave results. Replays use the server's positions online. A striped interval means the connection dropped long enough to skip part of the footage.

## Pick a car

| Model | Power | When to use it |
| --- | --- | --- |
| Vespro GT | Pack Leader | Stay within 12 m of another car for extra speed. |
| Falco S | Pursuit | Recharge boost faster when more than 8 m behind the leader. |
| Sirena R | Flow | Earn extra charge and a longer burst on drift release. |
| Brina RS | Tempo | Use the wagon's high grip for clean corners and a higher speed limit. |
| Nivale E | Live Wire | Drive near a boosting rival to refill the electric fastback's large tank. |

**Garage → Build → Model → Compare** puts two stock cars side by side. The left arrows select a reference. The right arrows change your car. Longer bars indicate more speed, tank time, grip, slide or charge. For acceleration, steering and braking they indicate a quicker response. Top speed assumes full throttle on level pavement. Boost time assumes a full tank and no extra charge. The grip scale sets the Vespro GT at 100%.

Choose **Driver power** beside the car name or in the garage. Any car can equip any of the 16 powers. Highlight one with your mouse, arrow keys or D-pad to see how to trigger it, what it pays and how long it takes to recharge. On a touchscreen, tap once to inspect and again to equip. **Factory** switches back to the model’s standard power.

- For a clean run, **Tempo** raises top speed by 14 km/h after four clean seconds. **Apex** rewards cutting inside with up to 26 km/h and seven points of boost per second.
- In traffic, **Slingshot** turns a one-second draft into 2.1 s of free boost as you pull out. **Live Wire** steals a ride on the closest rival’s boost trail without draining their tank.
- For ramps, **Skyhook** adds up to 8 boost and a 1.30 s burst on landing. Aim the car down the road and settle the sideways slide before the wheels touch to stretch the burst to 1.75 s.
- For contact, **Sentinel** grants a shield every second pickup. **Bullseye** rewards hitting a rival with a 1.95 s burst and up to 35 boost.

**Shiftgate** is available on any car. Follow the next rival 7–28 m ahead on the same road. A cyan target appears when both cars are clear. Press Q, controller Y or the power badge and track their line for 0.8 s. The defender can dodge, shield or jump. The swap keeps both drivers' speed and inventory. The attacker gets 18 boost and a short exit burst. After 0.2 s of tracking you can recover up to 15 boost if the road gets blocked, another car cuts in or your target dodges clear of your starting lane or jumps. Breaking your own lock or hitting a shield pays nothing. The final 56 m are protected. Successful swaps recharge in 12 s.

In **Garage**, drag the car to inspect it. Mix a street, trike, six-wheel, raised or hover chassis with fins, a high wing, sport aero or clean bodywork. Pick a paint colour, a gloss, chrome, matte or pearl finish, a wrap and a separate door sticker. Model and power affect the drive. Cosmetic choices keep identical collision widths and grip.

## Offline edition

Open `Turbolido.html` in a recent desktop browser. The file bundles the single-player game, including the series, garage, rivals, all three circuits, music and instant replays. No connection is needed. Keep the file at the same path and use the same browser profile to retain cars, records and championship progress. Some browsers restrict saves for local files. Multiplayer is in the server edition below.

To build the offline file from source, run `npm ci` and `npm run build:solo`. The file appears under `artifacts/portable/Turbolido.html`. `npm run test:portable` checks the file in a disconnected browser with just the initial document served from memory. On a desktop that permits local navigation, add `-- --file` to check opening it directly.

## Multiplayer package

Unzip `Turbolido-server.zip` and run `node server/index.js` inside its Turbolido folder. Use Node.js 22.13 or newer. The ZIP contains the production client, server and required dependency. Open [localhost](http://localhost:3000) on this computer, or follow [Race with friends](#race-with-friends) below. For local-only access run `node server/index.js --local`.

To build the ZIP from source run `npm ci` and `npm run build:server`. The result is `artifacts/release-server/Turbolido-server.zip`. `npm run test:package` extracts the ZIP in a temporary folder, serves the game, and starts two connected players on an eight-car grid.

## Run locally

Use Node.js 22.13+ and npm. Node 24 was used for testing.

```sh
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). For a production build, stop the development server and run the following commands.

```sh
npm run build
npm start
```

Or run the service in Docker.

```sh
docker build -t turbolido .
docker run --rm -p 3000:3000 turbolido
```

### Race with friends

The server listens on `0.0.0.0` and reads `PORT`, defaulting to `3000`. Other devices on the same network can open `http://<host-LAN-address>:3000` when the firewall allows it. Open this address on the host too so that copied invites work on the other devices.

For internet play, run one Node process behind HTTPS with WebSocket upgrades enabled at `/race`. Serve the app at the site root. All players in a room need to reach that same process. A static file host alone cannot run the simulation. Rooms, reconnect tokens and results live in memory and expire on restart. Codes are intended for casual groups. There are no accounts or persistent rankings.

## How it works

- [Room server](server/rooms.js) runs the race at 60 Hz and sends authoritative snapshots at 20 Hz. The browser predicts its driver's motion and smooths corrections. A dropped connection gives a bot the controls and reserves the seat for 12 seconds from detection. Keep the tab open for automatic recovery. Reloading discards the token.
- [Shared simulation](shared/sim.js) handles drafting, collisions, fixed pickup lanes, projectiles, jumps and placement. [Vehicle dynamics](docs/vehicle-dynamics.md) explains tyre slip, the road-following model, load transfer and the visible springs and wheels.
- [Renderer](docs/gpu.md) automatically selects WebGPU on capable desktops. Try `/?gpu=1` on HTTPS or localhost to request WebGPU, or `/?gpu=0` for WebGL 2. Resolution and lighting cost adapt to the device. A hardware-accelerated browser is recommended.
- [Audio](docs/audio-review.md) combines original music, a pitched engine loop, shifting harmonics, wind, tyres, pickups and contact sounds.

## Verification

| Command | Coverage |
| --- | --- |
| `npm test` | Simulation, vehicle dynamics and live WebSocket tests |
| `node scripts/race-balance.mjs --full` | [2,322 races](docs/race-pace.md) measuring lead time, passing and differences in skill. Omit `--full` for a short run |
| `node scripts/lane-probe.mjs` | [78,350 attempts](docs/lane-probes.md) across ramps, joins and linked rewards |
| `npm run test:portable` | Embedded solo build, startup, garage, powers, circuits, drive and pause without network access |
| `npm run test:keyboard` | Keyboard editing, conflicts, saved bindings, solo controls and multiplayer inputs over loopback |
| `npm run test:network` | Eight loopback drivers, frame intervals, missing snapshots and bandwidth |
| `npm run test:browser` | Two clients on a running server, garage, touch, disconnect, results and rematch |
| `npm run test:saves` | Download and reload a series on a running server, including denied browser storage. Add `-- --portable` after building solo to transfer into the offline edition. |
| `npm run test:rematch` | Miss both lobbies in three races, recover steering and music, verify only the unassisted win counts |
| `npm run test:progress` | Interrupted finishes, concurrent records, garage edits and exporting a conflicting championship |
| `npm run test:finish` | End-of-race camera and replay on the production build, a real socket reconnect and rematch |
| `npm run test:replay` | Five-lap solo replay, touch and controller controls, four screen sizes and unchanged championship scoring |
| `npm run test:webgpu` | Headless Chromium render checks with SwiftShader, including lighting tiers and a portrait resize |
| `node scripts/race-balance.mjs --full` | Five-lap skill, difficulty, passing distances and lead duration across 2,322 scripted races |
| `node scripts/rival-plans.mjs --full` | Try every power on every car over eight Tour rematches without steering |
| `node docs/mixed-grid.mjs --summary` | Compare two driving styles with six bots. Set `GRID=8` for eight scripted drivers. |

The browser scripts use `/usr/bin/chromium` by default. Set `CHROMIUM` to override it. Set `RACE_URL` for a different local server in the multiplayer test. The WebGPU check starts its own Vite process. Set `AO=1` to exercise its GTAO fallback. Captures go under `artifacts/`.

Read the [adversarial review](docs/validation.md), [driving results](docs/driving-review.md), [mixed-skill racing study](docs/mixed-grid.md), [game and shader references](docs/references.md) and [vehicle design studies](docs/car-references.md).

## Credits

The course, vehicles, instrument graphics and liveries were built for Turbolido. The [coastal panorama](docs/lido.md) combines our harbour, island height field and a CC0 sky by Greg Zaal and Jarod Guest. The Sound plugin generated the engine recording and [seven original instrumentals](docs/audio-review.md). The garage plays *Lido Days*. Costa Lido pairs *Sunbreak* with *Spumante*, Caldera pairs *Cinder* with *Heatline* and Nami pairs *Nightshift* with *Afterimage*. [Road maps](docs/pavement.md) use credited CC0 scans from Poly Haven. The client uses Three.js and Barlow / Barlow Condensed. [Third-party notices](public/third-party.txt).
