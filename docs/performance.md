# Renderer performance checks

See [What loads before GO](grid-warmup.md) for the six-circuit shader checks, large buffer allocations, garage loading and progress meter. The [January live starts](grid-warmup.md#live-starts) compare current and older builds at both equal and default output sizes.

Run `npm run perf` after `npm ci` with Chromium installed. Set `CHROMIUM` to the executable path if needed. For one course, run `FRAMES=30 npm run perf -- lido`. Set `NATIVE=1` to ask the local Chromium installation to choose its own WebGL driver. Check the reported driver before interpreting results.

The test launches an isolated tab per course, draws the same eight-driver field near the first pickups, warms four frames and advances the cars by a metre per sample. The output includes the browser version, driver and actual drawing buffer size. The default is 12 samples. The scene is rendered with the game modules, independent of networking, menus and physics timing.

- **Submit** measures the wall time to issue commands and includes pending frame waits. It can reflect GPU back pressure.
- **Complete** includes a synchronous one-pixel read to finish the frame. The game never makes this read. It serializes work and overstates normal pipeline latency.
- **CPU** sums browser process CPU time, including SwiftShader workers, divided by the frame count. Four cores running simultaneously can contribute four CPU seconds in a wall second.
- **Calls and triangles** cover all rendering passes. Compare matched graphics paths, cameras and pixel counts. Driver timings on shared machines vary considerably.

## Counting writes per scene pixel

Run `OVERDRAW=1 SHOTS=/tmp/lido QUALITY=speed STATION=70 npm run perf -- lido`. Omit the course name for all six. The output includes a normal view and a heat map named `lido-writes.png` at the same station. Dark blue means one write, teal two, yellow three, orange four, red through pink five to seven and white eight or more. A nearly black pixel received no colour.

The extra frame runs **after** the timed samples in the isolated test tab. It keeps the race geometry, shaders, depth tests, alpha discards and draw order. Beginning at white, each surviving colour write multiplies one channel by 0.75. A final readback converts those channels to separate counts for opaque, cutout and transparent draws. This requires a single-sample floating-point WebGL race target. Use Performance mode for comparisons.

`coverage.writes` gives the mean contribution of each kind per scene pixel. `once` and `upToThree` are fractions of the full viewport receiving exactly one or one to three writes. `q95` and `max` describe the combined count per pixel. Each channel saturates at 32 and `clipped` reports how many channels reached that limit. The counts exclude the clear, shadow maps, post-processing and browser UI. A rejected fragment can still cost GPU time, so use the timing results alongside the heat maps.

## Measuring the start of a live race

Run `npm run build` and then `QUALITY=speed FRAMES=32 npm run perf:race` for all six courses. Append `-- vale` to check just Bellfort. Set `BUILD` to a second build's `dist` directory to compare the same browser and harness against another revision. `RAW=1` includes the individual frame intervals.

Use `DPR` to set the browser's device scale factor while keeping the same layout. For example, `DPR=0.425` puts this test below the older software renderer's pixel cap. Check `firstSize` and `lastSize` for the actual scene and output dimensions. With `LINKS=1` the test can read the worker's canvas dimensions on older builds that lack a size report. Only the output dimensions are available in that case.

This opens the production WebGL game at 1024 × 614 in a fresh browser context for each circuit. It chooses **Single player → Full race**, holds the throttle against seven bots, and times 32 consecutive intervals starting with the first live picture. It checks that the car moved on the requested circuit and the worker stayed active. Each row reports the following measurements.

- **clickWaitMs** measures the delay between the test requesting the click and the browser delivering it. This can include time for the button to settle.
- **gridMs and firstLiveMs** start at the actual **Full race** click. They stop at the first grid and live pictures respectively. The latter includes the countdown.
- **gridReused** records when a slow software race can keep the first picture through solo warmup. The renderer waits for the first draw and all required programs. If a texture, reflection, body, camera or viewport changes, it draws the grid again.
- **workerFps and pictureMs** measure fresh replies from the drawing worker. On software WebGL, each reply waits for GPU completion. Hardware WebGL can acknowledge a submission earlier. Neither counts physical monitor refreshes.
- **pageMs** measures gaps between browser animation callbacks. **timerMs** measures a separate 20 ms page timer to help distinguish a delayed repaint from a blocked main thread. A delayed timer alone cannot identify the cause of a stall.
- **p95, max and over100** report the 95th percentile, the longest interval and how many gaps exceeded 100 ms. With an overloaded renderer, compare the percentiles and keep the number of samples fixed.

Add `LINKS=1` to count WebGL program links in the production drawing worker. For example, run `LINKS=1 RAW=1 QUALITY=speed FRAMES=32 npm run perf:race -- lido` after building the game. The probe runs only in this test browser.

- `programs.warmed` counts links through the last acknowledged grid or countdown picture, including the menu. `programs.live` counts additional links by the last measured frame.
- `firstUse` has the same fields for the first call to `useProgram` on each program. This counts bindings. It cannot tell when the driver finished compiling, or whether that program drew a visible pixel.
- Each entry in `programs.intervals` identifies the first picture that reported new links. It gives the race tick, the driver’s distance in metres and the number of new links. A link can be queued before the expensive first use. Compare with `RAW=1` frame intervals before attributing a hitch to a shader.
- The probe intercepts the worker script, which changes browser caching during startup. Use the same flag on both builds. For an ordinary cold-load test leave it off.

Compare like-for-like results with the same adapter, quality, CPU allocation and background load. Check ticks and metres too. A live race can cover different ground when frames arrive late. Use the fixed-camera test above to isolate graphics costs.

## Performance mode across six circuits

These archived runs predate the 720p minimum. The [January comparison](grid-warmup.md#live-starts) includes the new floor and reports the resulting change in live frame times.

The eight-car scenes below took **51–55% less time per completed frame** in [675b58a](https://github.com/cktang88/racing-game/commit/675b58a) than in [4cf24cc](https://github.com/cktang88/racing-game/commit/4cf24cc). This includes a change in starting resolution from **883 × 496 to 640 × 360** at the same 1080p viewport. That cuts the pixel count by 47% and softens thin details such as lettering. The renderer also submits fewer draws and triangles. For example, on Spire Pass it skips rocks hidden behind the road and sends smaller groups of bridge beams.

These tests used a software driver with a blocking readback on each frame. The ratios describe the sampled views on this machine. A full race on a graphics card can give different results.

| View | Start (m) | Completed frame (ms) | Before ÷ after | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Costa Lido · flying boat | 1,256 | 1,436 → 688 | 2.09× | 247 → 212 | 256,326 → 205,325 |
| Caldera Run · crater rim | 2,548 | 3,193 → 1,436 | 2.22× | 248 → 228 | 306,616 → 230,648 |
| Nami Crossing · harbour | 1,451 | 1,973 → 968 | 2.04× | 207 → 187 | 237,548 → 187,736 |
| Spire Pass · flypast | 2,027 | 1,816 → 828 | 2.19× | 210 → 187 | 403,178 → 224,428 |
| Via Imperia · circus | 90 | 2,447 → 1,119 | 2.19× | 306.5 → 240 | 321,018 → 268,134 |
| Bellfort Vale · joust | 2,895 | 1,637 → 750 | 2.18× | 226 → 203 | 298,602 → 253,307 |

[All 24 runs](racing/performance-preset.csv) · [Per-pixel counts by pass](racing/frame-writes.csv)

The heat maps show one extra frame from the first run of each build. Blue means the scene wrote a pixel once. Pink and white mark overlapping layers, such as the spray in front of the cars. At the circus, the share of pixels written one to three times rose from 54% to 77%. Reflections and spray still make the harbour expensive, with 35% of pixels outside that range.

![Surviving colour writes at six locations. Mean writes per scene pixel dropped on every circuit, from 2.35–4.24 to 1.83–3.10.](racing/frame-writes.png)

### What happened in live races

The same builds also ran **Single player → Full race** with the throttle held and seven computer drivers. Across the 192 intervals per build, fresh worker pictures arrived **1.46× as often**. The 95th-percentile gap fell in each race. WebGL started 87 additional program links after GO on the older build and three on the newer one.

| Circuit | First live picture (s) | Mean gap (ms) | Throughput ratio | 95th percentile (ms) | New links |
| --- | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 20.8 → 26.8 | 1,194 → 870 | 1.37× | 2,043 → 1,194 | 18 → 0 |
| Caldera Run | 19.9 → 22.8 | 1,070 → 875 | 1.22× | 1,768 → 1,306 | 15 → 0 |
| Nami Crossing | 21.9 → 25.5 | 1,255 → 856 | 1.47× | 1,950 → 1,655 | 12 → 0 |
| Spire Pass | 23.2 → 24.1 | 1,244 → 838 | 1.48× | 2,091 → 1,307 | 12 → 1 |
| Via Imperia | 24.9 → 28.0 | 1,645 → 975 | 1.69× | 2,788 → 1,376 | 20 → 2 |
| Bellfort Vale | 23.4 → 25.4 | 1,161 → 753 | 1.54× | 1,660 → 1,081 | 10 → 0 |

[Race and page timings](racing/live-races.csv) · [Every worker interval](racing/live-intervals.csv)

The first live picture took 3.1 seconds longer on average. These archived runs used the timer in `17c4c88`, which started when the test requested a click. That includes the browser’s wait to deliver the click, shader warmup and the countdown. Since `2ea1237` the test reports the click delay separately. Compare new runs with the older times by adding `clickWaitMs` back to `firstLiveMs`.

The software adapter was heavily overloaded. Its combined throughput rose from 0.79 to 1.16 worker pictures per second. Page animation callbacks still stalled for over a second in several races. The separate 20 ms page timer usually kept running, with 95th-percentile gaps of 23–38 ms in the newer build and one gap of 504 ms. These timings cannot establish steering latency on a laptop.

Each build ran once per course on two assigned CPU cores using Chromium 156, SwiftShader and the production drawing worker. Both builds used a 1024 × 614 viewport with the same 115,200-pixel scene budget. `LINKS=1 RAW=1 QUALITY=speed FRAMES=32` collected 32 intervals covering 384 ticks per race. The routes differed slightly as cars moved. The ratio divides the older mean interval by the newer one. To combine courses, divide the total times for all 192 intervals.

### Reproducing the fixed-view comparison

Use the same [test harness](../scripts/performance.mjs) and [write counter](../scripts/overdraw.mjs) from `675b58a` with the working directory set to each checkout. For each course, run one pair and reverse the order for the second pair. Replace `STATION` with the distance in the table and change the circuit ID and output folder for each test.

```sh
PROFILE=four-core LAPTOP=1 QUALITY=speed STATION=1256 WARM=4 FRAMES=8 \
  OVERDRAW=1 SHOTS=/tmp/lido-1 node /path/to/675b58a/scripts/performance.mjs lido
```

Chromium 156.0.8078.79 used ANGLE SwiftShader on Linux with two assigned CPU cores. The four-core browser profile selects the normal WebGL graphics path by overriding device hints and hiding software detection during initialization. Each run warms four frames and measures eight at 60 m/s, moving one metre per frame. The table averages the two run medians per build and computes ratios before rounding. The 90th percentile in each eight-frame run is its slowest frame. Timing varies with host load.

## Adaptive graphics on a four-core profile

To reproduce the starting resolution of a 1080p laptop, use `LAPTOP=1 PROFILE=four-core FRAMES=8 WARM=4 node scripts/performance.mjs lido`. Check for `"viewport":[1920,1080]` in the output. `LAPTOP` changes only the desktop viewport. `PROFILE` supplies the device hints. The phone preset takes precedence over the desktop viewport.

**No setting draws fewer pixels than 1280 × 720**, unless the window itself has fewer. This covers Adaptive, Performance, phones and software WebGL. On devices that report at most four logical cores or at most 4 GB of memory, Adaptive races at that size with the cheaper lighting. Elsewhere it moves between the full size (up to 2.45 million pixels) and 720p. The instruments, nameplates, menus and touch targets keep their normal resolution.

A smaller race picture is enlarged with AMD FidelityFX Super Resolution 1 before it reaches the canvas. WebGL uses one edge-adaptive pass in `client/film.js`. WebGPU uses Three's `FSR1Node`, which adds a light sharpening pass. Phones and software WebGL skip it.

Frame pacing adjusts resolution while driving. On hardware it times the drawing itself, from the first command to the finished picture. A slow network, a busy page or a 30 fps power-saving cap therefore never lowers the graphics. A run of four frames slower than 16 fps or eight below 22 fps lets the renderer react early. Recovery needs sustained headroom above 54 fps. If a device still cannot hold 34 fps at the floor, a rescue tier keeps 720p, uses the shortest scenery ranges and leaves the enlargement to the browser. A size that turns out too slow is retried after twice the wait each time.

On SwiftShader with the hardware path forced, one Costa Lido view at 1920 × 1080 took a median 481 ms at 720p, 551 ms with the WebGL upscaler and 1,358 ms at full size with full lighting. This only shows relative shader cost. Use the benchmark page for real hardware.

**Performance** always races at 720p. **Maximum** keeps its full effects and disables adaptive scaling. The stationary garage has its own budget.

## WebGPU warm-up

After the first picture of the grid, WebGPU prepares one example of every material and vertex layout in the scene, including hidden effects. It then draws the cheaper tier and the upscaler once, since Adaptive can switch to them mid-race. The [current wait](grid-warmup.md) uses a 15-second progress deadline with a 30-second cap. An earlier version used a six-second wait. In that earlier 24-second Lido test on SwiftShader, switching graphics tiers built 12 pipelines after GO, down from 91. Loading grew from 19 to 25 seconds on the CPU renderer. See the [six-circuit retest](grid-warmup.md#webgpu-first-use) for the later changes. The render worker also hands decoded bitmaps straight to WebGPU instead of copying them through a canvas.

## Benchmark page

Open `/benchmark` on any deployed or local server. It measures WebGPU and WebGL in turn on the same fixed views, waits for the GPU after every four frames and so is not limited by the display's refresh rate. Each graphics tier runs twice, in opposite order, to balance out heat. Before that, it loads the grid like a real race and drives the same road twice for 20 seconds with normal frame pacing. A freeze (over 50 ms) that is gone the second time came from first use. The optional heat test drives for five more minutes. **Copy results** gives JSON with the build, browser, GPU and every figure.

**Settings → Show stats** adds a line at the top edge with FPS, the slowest frame in the last half second, WebGPU or WebGL, the GPU, drawn → shown resolution and online ping. When a device gets WebGL, Settings also gives the reason.

### First pickup row

The comparison below covers eight warmed frames on each circuit. It measures completion time including a blocking readback, so use the ratios to compare these builds on this host. The numbers cannot predict a laptop's FPS. The simulated device took the regular WebGL lighting path on Chromium 156.0.8078.79 with ANGLE SwiftShader on Linux. The four-core profile overrides the reported device hints and masks software detection during renderer creation. The actual driver is printed with every result.

| Circuit | Start (m) | Median complete (ms) | Before ÷ after | Mean CPU (ms) | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 88 | 4,490 → 2,001 | 2.24× | 7,600 → 2,619 | 337 → 219 | 446,506 → 216,676 |
| Caldera Run | 74 | 3,571 → 1,999 | 1.79× | 10,676 → 6,039 | 354 → 233 | 505,289 → 281,722 |
| Nami Crossing | 35 | 2,509 → 1,175 | 2.14× | 7,286 → 3,591 | 332 → 236 | 495,715 → 282,038 |
| Spire Pass | 90 | 1,569 → 759 | 2.07× | 4,840 → 2,280 | 306 → 212 | 464,440 → 277,674 |
| Via Imperia | 91 | 2,788 → 1,210 | 2.30× | 8,454 → 3,661 | 527 → 304 | 764,774 → 343,070 |
| Bellfort Vale | 77 | 2,054 → 922 | 2.23× | 5,978 → 2,859 | 400 → 250 | 585,435 → 307,368 |

Both revisions used the [same test script](../scripts/performance.mjs) from `bde8d59`, four warm-up frames and eight cars moving at 60 m/s. The viewport was 1024 × 614 in both runs. Revision `904568e` rendered 1024 × 614, while `efc59a9` rendered 768 × 460. The comparison includes culling, shadow and car detail changes as well as the smaller buffer. The camera travels just eight metres in this test. Heavy traffic, a different sightline or varying load on the host can change the result.

Run from each checkout with the same copy of the script, dependencies and browser. Add `STATION=478` for another part of a lap or `SHOTS=/tmp/frames` to save PNGs. Leave out `PROFILE` and set `NATIVE=1` when measuring the actual local graphics adapter. Check the reported driver before interpreting the results.

```sh
PROFILE=four-core FRAMES=8 WARM=4 node scripts/performance.mjs lido caldera nami spire delta vale
```

### Approaches to scripted events

The [28 individual runs](racing/event-frame-times.csv) include two passes per build at seven locations. The median completion time improved in every location. The grove remained expensive even after halving the work on the browser processes. These ratios describe this particular software renderer and course sample. Actual frame rates depend on hardware, browser and traffic.

| Approach | Start (m) | Complete (ms) | Before ÷ after | CPU (ms) | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Spire Pass · Fir Hollow | 478 | 2,441 → 1,583 | 1.54× | 5,646 → 2,732 | 558,046 → 294,808 |
| Bellfort Vale · joust | 2,912 | 2,531 → 1,325 | 1.91× | 4,556 → 2,178 | 493,259 → 326,134 |
| Via Imperia · procession | 4,072 | 5,541 → 1,792 | 3.09× | 8,969 → 3,172 | 796,186 → 419,210 |
| Costa Lido · breakwater | 655 | 4,727 → 1,864 | 2.54× | 9,792 → 3,151 | 616,223 → 350,172 |
| Nami Crossing · bridge | 1,451 | 3,239 → 1,476 | 2.19× | 6,053 → 3,376 | 478,795 → 242,276 |
| Caldera Run · opening straight | 74 | 4,841 → 2,314 | 2.09× | 11,002 → 4,777 | 505,212 → 273,912 |
| Caldera Run · first blast | 602 | 6,222 → 1,958 | 3.18× | 11,302 → 4,334 | 470,742 → 254,584 |

Each comparison uses Chromium 156 with SwiftShader, a 1024 × 614 viewport, eight cars and the four-core browser profile. The browser launched with three shared CPU cores selected. SwiftShader could schedule its own threads outside that set. The scene buffer was 1024 × 614 at `904568e` and 768 × 460 at `086a5ea`. The results include changes in lighting and geometry as well as resolution. Both builds used the same script as the first pickup row above.

We ran each pair in one order and then the reverse. Each cell averages the two run summaries for that build, rounding only for display. Shared-host timings vary considerably. At the joust, for example, the two baseline medians were 1,463 and 3,599 ms. Use the CPU and triangle counts alongside the wall times. For a local comparison, use the same command at each revision and change the station and circuit together.

```sh
PROFILE=four-core FRAMES=10 WARM=4 STATION=2912 node scripts/performance.mjs vale
```

### Bridge, airshow and street views

With the new roads and bridges, an eight-car field finished each sampled frame in about half the previous time on this software renderer. CPU work fell **47–62%** across the six views. The [24 runs](racing/road-frame-times.csv) compare the same sections at `904568e` and `d4b196f`. The latter includes the smaller buffer, changes to shadows and visible geometry, and the new scenery. The results measure those changes together.

| View | Start (m) | Complete (ms) | Before ÷ after | CPU (ms) | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Costa Lido · flying boat | 1,256 | 3,590 → 1,238 | 2.90× | 8,516 → 3,243 | 353 → 244 | 512,058 → 253,852 |
| Caldera Run · rim | 2,548 | 4,438 → 2,093 | 2.12× | 11,066 → 5,418 | 384 → 246 | 581,898 → 296,336 |
| Nami Crossing · port | 1,451 | 3,401 → 1,740 | 1.95× | 7,276 → 3,329 | 311 → 202 | 478,648 → 235,108 |
| Spire Pass · flypast | 2,027 | 3,103 → 1,241 | 2.50× | 6,836 → 2,740 | 354 → 210 | 739,009 → 398,136 |
| Via Imperia · circus | 90 | 3,405 → 1,314 | 2.59× | 8,814 → 3,394 | 531 → 306 | 790,278 → 318,610 |
| Bellfort Vale · joust | 2,895 | 2,265 → 1,033 | 2.19× | 4,743 → 2,496 | 321 → 224 | 480,063 → 297,090 |

For each row we ran one pair in each order. We warmed four frames and measured ten as the field moved forward one metre per frame. Each cell gives the mean of the two run summaries per revision. **Nami had the smallest gain.** Its two new medians were 1,412 and 2,069 ms, versus 2,560 and 4,242 ms before. Variation between trials is one reason to check the CPU and geometry counts as well as wall time.

We used the same script from `d4b196f` in both checkouts. The four-core profile simulated device hints on Chromium 156.0.8078.79 with SwiftShader. The 1024 × 614 viewport drew 1024 × 614 on the control and 768 × 460 on the new build. We launched Chromium with three CPU cores selected. A later check showed that SwiftShader could move its worker threads outside that set, so those threads could compete directly with other rendering work on this host. These are short, synchronized readback tests. They cannot predict a full lap’s frame rate on a hardware GPU.

```sh
PROFILE=four-core FRAMES=10 WARM=4 STATION=2548 node scripts/performance.mjs caldera
```

The [earlier set of 24 runs](racing/bridge-frame-times.csv) covers the same views at `904568e` and `8505284` before the roadside changes. Its graphics threads could share cores with a concurrent championship test.

## Software WebGL in Performance mode

At the time of this measurement, software rendering allowed **Performance** 115,200 pixels and **Adaptive** 165,000. Both now use 720p. At 1024 × 614 the car and scenery go from 524 × 314 to 438 × 262. The road texture and distant cars get softer. The HUD and controls keep their native resolution and the garage keeps its separate budget.

These [24 software runs](racing/software-frame-times.csv) used the actual SwiftShader detection path on Chromium 156.0.8078.79. Each row compares the average of two run summaries per build. We swapped the order on the second pair. The car count and camera path stayed the same. Median draw calls and triangle counts varied by less than 1% within each set of four runs. Across the six views the renderer used 14–24% less CPU time per frame. Completion time fell in five views. **The Caldera arch got slower in this sample.** The two control medians there were 344 and 483 ms, so a single run would tell a very different story depending on which we picked.

| Circuit | Start (m) | Complete (ms) | Before ÷ after | CPU (ms) | CPU reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bellfort Vale | 2,912 | 369 → 286 | 1.29× | 752 → 595 | 20.9% |
| Spire Pass | 478 | 468 → 392 | 1.19× | 972 → 735 | 24.3% |
| Nami Crossing | 1,451 | 421 → 248 | 1.70× | 1,036 → 796 | 23.2% |
| Costa Lido | 790 | 256 → 211 | 1.21× | 759 → 605 | 20.2% |
| Caldera Run | 2,548 | 414 → 471 | 0.88× | 1,062 → 875 | 17.6% |
| Via Imperia | 90 | 431 → 378 | 1.14× | 855 → 738 | 13.7% |

The control used `8505284`. The second checkout had the [buffer change](../client/frame-budget.js) from `6f8a6f1` applied to `2fbb628`. These two snapshots share the same scenery and benchmark code, before the roadside art update. Each run launched Chromium with three cores selected and used the same eight cars. The graphics threads could change their own CPU assignments. Use this command for the bridge view.

```sh
PROFILE=device QUALITY=speed FRAMES=12 WARM=5 STATION=2548 node scripts/performance.mjs caldera
```

### Caldera arch retest

The inconsistent result at the arch prompted a [longer run at the same spot](racing/rim-check.csv). We used the same two builds and software driver and ran without another rendering job. The browser launched with three cores selected. SwiftShader could move its own threads. We alternated the order in two blocks of four trials (ABBA, BAAB), with seven warm-up frames and 30 measured frames per trial. The field travelled farther than in the short sample above.

| Mean of four trials | 524 × 314 | 438 × 262 |
| --- | ---: | ---: |
| Median completion | 393.5 ms | 303.0 ms |
| 90th percentile completion | 445.6 ms | 380.0 ms |
| CPU per frame | 1,174.5 ms | 905.9 ms |
| Median draws / triangles | 238 / 263,698 | 238 / 263,698 |

The smaller buffer cut median completion time by 23% in this test. Its slowest trial median (326 ms) was below the quickest control median (372 ms). Both sizes are still slow on SwiftShader. For a hardware measurement, check the driver and use **Pause → Settings → Last drive** during a race.

## Time to the first countdown

The rendering worker now continues building the course and cars in short tasks between screen refreshes. It can take up to four extra steps within 24 ms before reporting back. A change of circuit or window size interrupts this work. Texture uploads, shader compilation and the check that the grid has actually drawn still happen on the frame path. The renderer on the main page keeps the shorter slices it shares with input.

We measured [16 starts](racing/worker-load-times.csv) on Chromium 156 with WebGL 2 and SwiftShader, eight cars, a 1024 × 614 viewport and a three-core launch setting. SwiftShader could also use cores outside that set. Each run opened a fresh browser context against a local production build, selected **Single player** and immediately started a race. Times start at the **Full race** click. The first column ends when the meter reaches the car preparation stage and the second when the countdown is released. Rows average two runs per version, reversing the order on the second pair.

| Circuit | Start of car preparation (s) | First countdown (s) |
| --- | ---: | ---: |
| Bellfort Vale | 5.08 → 3.52 | 12.29 → 9.76 |
| Via Imperia | 4.64 → 3.59 | 11.94 → 10.28 |
| Spire Pass | 4.05 → 3.25 | 13.97 → 11.81 |
| Costa Lido | 3.72 → 3.50 | 10.98 → 10.48 |
| **Mean** | **4.37 → 3.47** | **12.29 → 10.58** |

The average countdown arrived **1.71 seconds earlier**. The main page also scheduled a timer every 16 ms to check for stalls. Its average 95th-percentile delay increased from 3.8 to 4.9 ms. The worst single delay in the new build was 206 ms. On a busy computer even a separate worker can compete with the page for CPU time.

The control was `6f8a6f1`. The comparison used only the worker change from `b9263e6`, merged as `bfccffc`. Both builds ran on the same host as a longer driving test on separate cores. Local assets, two samples per circuit and a software renderer limit what these results say about a first visit over a network.

## December 27 pass

At a fixed initial pack before the first pickups, the cell culler reduced submitted triangles without splitting the road into more draws. The camera test checks 54 views on each course including both cuts, crests, and portrait orientations. The visual test uses a static 658 × 394 buffer and the software path. Further scenery changes can move these counts.

| Circuit     |  Before | After culling | Reduction |
| ----------- | ------: | ------------: | --------: |
| Costa Lido  | 373,175 |       330,289 |     11.5% |
| Caldera Run | 475,429 |       426,111 |     10.4% |
| Nami        | 459,490 |       427,858 |      6.9% |

Two blocks of six warmed renders per build at 513 × 307 on four shared virtual CPUs measured lower total browser CPU time with the culler, converted textures and software terrain materials. The reductions averaged 21% on Lido, 43% on Caldera and 32% on Nami in this sample. These observations are noisy. In particular Nami uses the same scenery materials in both builds. Only the reductions in submitted geometry are deterministic. Software rendering remains much too slow for a competitive race in this environment. Use a hardware-accelerated browser for play.

Six 1K asphalt and gravel JPEGs were replaced with WebP at the original resolution. Road assets fell from 7,702,992 to 4,913,639 bytes. Each converted image measured over 39 dB PSNR. The mud normal map lost too much detail in the trial, so the mud set retains the original encoding. Static response compression reduced a measured 1,848,843 bytes of text to 519,672 bytes with Brotli and 560,337 with gzip. These counts cover all eligible files including deferred scripts. The initial page fetches a subset.

For WebGPU validation, use `npm run test:webgpu` and the [graphics notes](gpu.md). For server and multiplayer timing, see [network checks](network-review.md).

## Street reflections

The car’s cubemap blends two lighting stations as the car moves between them. A single lookup per colour channel returns the same linear-light interpolation encoded in sRGB. The second half of each transition swaps the two source pixels. That lets all six circuits share at most 33 tables of 64 KiB each (2.06 MiB), allocated on first use. The old tables used 65 KiB. The baked faces are opaque, so the road sampler skips blending alpha. Reflection resolution and all four roughness levels are unchanged.

Run `node scripts/probe-perf.mjs` with Node 22.19 or later to time CPU work in isolation. To compare revisions, write the earlier module to a local `.mjs` file under the checkout and pass both paths. The script compares all 24 mip faces at 26 positions including the lap seam and rotates the trial order over 13 blocks of 440 updates. The unit tests also check every blend position against the sRGB transfer functions.

A paired run on December 30 with Node 24.22.3 measured median CPU time per update of 0.329 ms on `e60de65` and 0.190 ms with the shared tables. All 24 faces and mip levels matched at the 26 sampled positions. This measures only the blend and texture invalidation. It excludes the GPU upload and drawing the scene. Results vary on the shared test machine.

## When the car is parked

The hardware title camera now eases into place over 1.35 s, then the same accumulator as the garage takes four exposures on Auto or eight on Ultra. Each uses a different subpixel projection and the stationary shadow map. The camera then holds the result. Speed, reduced motion and software rendering skip the opening move. Speed and software skip automatic exposures too. Resizing, selecting another circuit, changing paint or finishing a texture batch wakes the camera. Driving or leaving the editor releases the two RGBA8 colour targets. Input and lobby messages remain live throughout.

Run `node scripts/idle.mjs` to count full scene submissions. This test drives the real scene using a counting renderer inside Chromium. A fixed sequence of 60 Hz callbacks in a single browser task isolates the camera from network completions. Before the change (`c529b24`), 600 idle callbacks submitted 600 frames. After it, the same callbacks submit zero. The 120 callbacks at entry submit 85 including the final four exposures. Repainting and resizing each submit five. Both builds submit all 60 requested driving frames. This measures work requested, without estimating device battery life or racing FPS.

## Eight-car traffic and prediction

The December 27 afternoon pass used `FRAMES=6 node scripts/performance.mjs` at 658 × 394 with Chromium 156 and the software WebGL path. The grid, poses, pickups and browser were held fixed. These are medians over six warmed samples.

| Circuit | Triangles before, fc48b3b | After, 766e392 | Reduction | Draw calls before → after | Completed frame in ms before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 329,413 | 247,938 | 24.7% | 256 → 243 | 1,971 → 1,490 |
| Caldera Run | 428,367 | 346,892 | 19.0% | 277 → 264 | 4,451 → 3,501 |
| Nami Crossing | 427,729 | 346,254 | 19.0% | 260 → 247 | 3,082 → 3,274 |

Nami's completion time increased despite lower geometry counts. Total browser CPU per frame moved from 3,348 to 3,585 ms on Lido, 6,200 to 5,937 on Caldera and 4,983 to 5,328 on Nami. These runs shared four virtual CPUs. Hardware frame rates require measurements on a physical device.

A wrapped opponent now shades the vinyl with the paint, including its accent, gloss and roughness. This removes overlapping geometry in the shadow and colour passes. In the Lido chase at 495 m, seven staged rivals and the full WebGL lighting path at 960 × 576 requested 560,172 triangles before the change, 483,064 with single-pass vinyl and 412,814 with the distance meshes as well. The start grid at this resolution kept its full geometry.

[Meshoptimizer](https://github.com/zeux/meshoptimizer#simplification) generates index lists offline for the three body profiles, with separate trike tails. The [bake](../scripts/bake-distance.mjs) pins the door patches, protects boundaries in the paint, and weights vertex normals, tint and UVs. Its 14 mm error setting is an optimization target. The game switches the three most expensive surfaces below 30 projected pixels per metre at the near end of a car and restores them above 34. The player keeps the high-detail model. A missing or mismatched list keeps the regular rival model. Rebuild the optional 71,503-byte Brotli asset with `node scripts/bake-distance.mjs` after changing opponent geometry. Verify it with `node --test test/traffic.test.js`.

For online play, the browser restores the exact fields defined by the [snapshot format](../shared/snapshot.js) before each forecast. A deterministic replay compared 40,863 forecasts from all circuits at 0, 66, 120 and 200 ms round trips. The last two groups included jitter, queueing and skipped packets. Serialized car state, projectile state and clock matched at each update in two runs with the execution order reversed.

Run `node scripts/prediction-perf.mjs` on Node 22.19 or later to time the prediction thread. Supply two checkout roots to compare them and verify agreement during warm-up. Each block contains 900 updates, eight cars, a 120 ms round trip and every eighth snapshot skipped. The script alternates checkout order over nine blocks per circuit. Comparing 766e392 with 58796c0, median microseconds per update were 309 → 270 on Lido, 381 → 374 on Caldera and 576 → 406 on Nami. Block times overlap on this machine. Real sessions also incur networking, simulation, UI and rendering costs.

## December 28, first race pass

The six-item layout leaves more road between pickup rows. At the standard 12-frame camera positions in Chromium 156 software WebGL at 658 × 394, the following medians compare 814473f with the first six-item layout.

| Circuit | Draw calls before → after | Triangles before → after | Median completion in ms before → after |
| --- | ---: | ---: | ---: |
| Costa Lido | 249 → 249 | 250,794 → 250,794 | 739.7 → 721.1 |
| Caldera Run | 270 → 258 | 337,200 → 317,798 | 1,232.0 → 943.5 |
| Nami | 252 → 241 | 283,753 → 273,339 | 1,018.7 → 903.2 |

The Lido test only sees the first row in both cases. CPU contention varied and Caldera consumed more browser CPU despite fewer submissions. These times include a forced wait on software rasterisation. They do not estimate hardware FPS.

A profile of the eight-car browser forecast showed the cost of checking every roadside prop on every 60 Hz substep. The forecast now keeps one local list of nearby obstacles and uses the same obstacle ID bit field as the network packet for local clears. It resets that mask at the next forecast. The shared sampler also skips trigonometry for centreline queries.

The warm-up equality checks in `scripts/prediction-perf.mjs` compared 2,700 updates in both orders. The new [obstacle regression](../test/prediction.test.js) checks a car hitting a cone directly in front of another car. Two separate runs per revision, each running its own recorded frames, measured median thread CPU per update across 18 blocks of 900 updates. Lido went from 221.8 to 194.2 µs, Caldera from 213.8 to 192.5 µs and Nami from 198.2 to 204.9 µs. Changes were small relative to run-to-run variation. The reduced allocations and overlap tests are reliable benefits. CPU timings remain workload dependent.

## December 28 · 07:00 UTC · simulation

Each car now starts with the same set of fields and property order, including optional paint, wheel and rank fields. Previously the all-bot warmup was fast, then the mixed grids took substantially more thread time. Profiles showed the same physics paths being optimised repeatedly. The main road also stores a contiguous double-precision curvature strip (16 bytes per metre plus an end sample). The simulation reads only this value when it already knows position, yaw and distance. Cut roads still use the full sample and their own distance scale.

Use Node 22.19+ or 24.2+ for `threadCpuUsage`. From the game root, compare two checkouts with **identical race rules**.

```sh
BLOCKS=11 TICKS=1500 node scripts/authority-perf.mjs ../before .
```

The script first compares the entire race state at block boundaries, including times, ranks, wheel motion, items and collisions. It ignores absent optional cosmetic fields on bots. Then it runs each checkout in its own process, alternating the order. Mixing two modules at one timed call site made even two identical copies of the game look different in the first experiment.

Each number below is the average of two run medians, in microseconds of thread CPU per 60 Hz tick. Each run used two warmup blocks followed by eleven measured blocks of 1,500 updates. Node 24.22.3 on a shared Linux host. All 117 state comparisons covering 175,500 ticks matched in **each** comparison.

| Layout | Eight bots | One player and seven bots | Eight player inputs |
| --- | ---: | ---: | ---: |
| Costa Lido | 23.5 → 22.8 | 48.9 → 18.8 | 46.5 → 21.4 |
| Caldera | 51.9 → 24.2 | 51.7 → 21.3 | 51.9 → 20.7 |
| Nami | 51.9 → 20.0 | 52.6 → 21.3 | 57.4 → 22.7 |
| Extended Lido | 32.1 → 32.6 | 57.2 → 24.6 | 58.4 → 26.4 |
| Extended Caldera | 62.7 → 35.7 | 62.5 → 26.7 | 62.6 → 23.3 |
| Extended Nami | 59.9 → 26.7 | 61.2 → 25.3 | 58.6 → 26.7 |

Lido bots ran first every time and showed little change. The benefit appears once a mix of drivers has raced on the same server. These figures exclude networking, drawing and sound. Benchmark them separately before estimating frame rate or room capacity.

## December 28 · 09:00 UTC · vehicle loading

All five models now supply their own cabins, fascias, sills, wheels and aero. Removing the older shared vehicle definitions reduced the main production script from 1,340.69 to 1,302.60 kB before compression and from 492.47 to 477.76 kB with Vite’s gzip measurement. An exact comparison of all 200 combinations of model, chassis, aero and detail tier matched 7,132,277 vertices and 9,240,420 triangles across the test set. The comparison also covered appearance attributes, index buffers, draw ranges, transforms, paint colour and opacity.

The distant opponent asset is now a sequence of short differences between vertex indices, with a full index on large jumps. Run `node scripts/bake-distance.mjs` after changing rival geometry. The baker decodes and compares all 30 lists against the original simplifier output before writing. Each list has a checksum and a source topology tag. The renderer keeps the close mesh during load and on failure.

| Distance asset on the same five bodies | Identity | Gzip, level 6 | Brotli, quality 6 |
| --- | ---: | ---: | ---: |
| JSON | 580,857 B | 164,699 B | 118,931 B |
| Packed, decoded directly into the index buffers | 126,847 B | 31,500 B | 29,840 B |

Twelve warmed frames per course on Chromium 156 at 658 × 394 in software WebGL, using the same dense field as above. The median draw and triangle counts were identical before and after. Timing moved both ways on this host. This change targets loading time and memory.

| Circuit | Calls | Triangles | Submit ms | Synchronous completion ms |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido | 225.5 | 263,213 | 9.95 → 11.75 | 448.7 → 480.35 |
| Caldera | 251 | 357,003 | 11.1 → 12.3 | 809.95 → 730.0 |
| Nami | 242 | 291,808 | 16.35 → 11.75 | 708.3 → 698.5 |

## December 28 · 11:00 UTC · replay, road uploads and Nami

Each 20 Hz replay frame stores every car independently. One word holds the 13 flags, item, rank and branch, another word marks active effects. The ten continuous values stay at their previous precision. The storage pages are 32 KiB. An arbitrary jump reads only two frames. The table measures car data only, excluding the recording's event list, projectiles, frame directory and JavaScript objects.

Run `node scripts/film-perf.mjs /path/to/bf3f326 .` on Node 22.19 or newer to compare with the prior format. Each circuit runs to the six-minute limit, including the cars rolling out after their finishes. All 64,803 comparisons at 60 Hz agreed on car states, items on the road, obstacles and projectiles. Event histories also matched. Seven alternating warmed blocks reported these median main-thread costs per eight-car snapshot or interpolated frame.

| Course | Car bytes before → after | Record µs | Replay µs |
| --- | ---: | ---: | ---: |
| Costa Lido | 8,171,520 → 3,080,192 | 16.63 → 16.09 | 9.61 → 6.82 |
| Caldera Run | 8,171,520 → 3,145,728 | 16.07 → 15.55 | 9.58 → 6.85 |
| Nami Crossing | 8,171,520 → 3,112,960 | 18.49 → 16.11 | 10.34 → 7.56 |

The scenery and road cullers now keep the unchanged part of an index buffer on the GPU. Complete camera traces reduced road index transfers by 48.6% on Lido, 43.0% on Caldera and 42.0% on Nami. Scenery saved 42.9%, 45.0% and 18.7% respectively. Nami also groups matching surfaces across districts. In a separate nine-position harbour test with seven nearby opponents, total index writes went from 9,974,664 to 9,078,216 bytes on WebGL and 15,905,512 to 14,658,880 on WebGPU. The latter includes initial creation. All 16,829,484 indices read back from active ranges matched the corresponding CPU data. Image differences were concentrated in lamps, bridge trim, brake smoke and signs.

Latest warmed scene sample in software WebGL, Chromium 156, 658 × 394, 12 exposures. The camera, ramps and wheels have also changed since 09:00. These numbers characterize the current scene. The index comparisons above use matched geometry.

| Course | Calls | Triangles | Submit ms | Synchronous completion ms |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido | 229 | 265,498 | 8.90 | 378.7 |
| Caldera Run | 254 | 359,084 | 11.05 | 727.7 |
| Nami Crossing | 236 | 295,907 | 11.25 | 636.2 |

The server's median tick cost ranged from 15.78 to 24.43 µs across nine workloads. Client prediction measured 75.5–88.6 µs per frame at 120 ms round trip with every eighth packet omitted. A separate eight-client loopback run measured 50.0 ms mean interval, 75.6 ms p99 and a longest gap of 93.5 ms across 1,600 intervals. The shared-loop repeat had a 163.7 ms maximum. See `scripts/authority-perf.mjs`, `scripts/prediction-perf.mjs` and `npm run test:network -- --isolated`. Loopback timings exclude internet transit.

## December 28 · 13:00 UTC · network packets and road lights

Version 2 keeps the first ten quantities in each car’s pose, folds rank and route into the flags and skips inactive effects. Projectiles and repeated events keep every defined value, including attacker IDs and sub-tick timestamps. Unknown fields fall back to a complete object. Every frame decodes on its own. A client and server advertising different versions continue to exchange the full named JSON format. Grid, results and physics rules are unchanged.

Run `node scripts/snapshot-perf.mjs /path/to/d59af5a .` for an equal-frame comparison. It takes two minutes of driving per circuit with eight AI drivers using full-length online IDs. All 7,200 decoded packets matched their named JSON sources. The wire data fell from 11,873,388 to 9,195,692 bytes, **22.55% less**. At 20 Hz this sample averaged 25.54 kB/s per driver receiving the field. These counts exclude transport headers. In the final paired run the median encoding time fell from 27.78 to 23.88 µs per frame. Decoding, including JSON parsing, fell from 39.43 to 15.00 µs with explicit field assignments. The [round-trip tests](../test/snapshot.test.js) exercise all 13 flag bits and all 20 optional effects against their field names.

`node scripts/network.mjs --isolated` also ran eight real WebSockets on loopback, with a worker reading on a separate event loop. Each run checked 1,600 intervals with no skipped frames. The last three compact runs averaged 50.0 ms between updates and 28.9 kB/s per driver. Their individual 99th percentiles were 58.7, 56.7 and 60.0 ms. The longest single gap was 84.2 ms. In five earlier runs using version 1, maximum gaps varied from 86.6 to 405.6 ms and payloads from 40.1 to 44.4 kB/s. Large outliers occurred on both sender and receiver even without concurrent rendering. Only the equal-frame comparison isolates the change in data volume. The local timings cannot predict service quality over the internet.

On the rainy circuit, retaining the edge of each clipped strip once and pairing closely stacked dim lanterns reduced the [peak reflection triangle count](nami.md#wet-weather-cost-on-the-extended-lap) by 28%. In a separate 12-frame scene check at 658 × 394 with Chromium 156 on software WebGL, the medians were as follows.

| Course | Calls | Triangles | Submit ms | Synchronous completion ms |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido | 231 | 266,470 | 16.30 | 581.90 |
| Caldera Run | 256 | 360,056 | 10.75 | 820.35 |
| Nami Crossing | 239 | 296,922 | 14.00 | 850.15 |

This camera samples the opening field, outside the market. Synchronous completion includes the software rasterizer and forced GPU readback. Hardware frame times require a run on the target device.

## December 28 · 15:00 UTC · skies and room broadcasts

[Compact panoramas](gpu.md#adaptive-cost) save **13.5–18 MiB** of resident sky texture storage and 172,978–431,860 WebP bytes per selected course. This keeps the full paint, lighting, reflection and road maps. Testing included both renderers and portrait close-ups. The small Nami atlas needed a two-starter-texel gap between the skyline lookup and the adjacent sky. Otherwise a horizontal band crossed the clouds high above the harbour.

The 658 × 394 software WebGL sample in Chromium 156 gave these medians over 12 completed renders. Costa Lido includes the display team in development. The completion column includes a forced readback. No hardware frame rate follows from it.

| Course | Calls | Triangles | Submit ms | Synchronous completion ms |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido | 232 | 266,830 | 11.35 | 482.40 |
| Caldera Run | 256 | 360,056 | 14.50 | 837.25 |
| Nami Crossing | 239 | 296,922 | 11.80 | 658.15 |

The nine simulation workloads took 15.54–28.84 µs per tick. Forecasting the field at a simulated 120 ms round trip took 83.4–97.1 µs per frame. Across three recordings of 7,200 frames, storing one replay frame took 16.08–17.10 µs and reading one took 7.93–8.70 µs.

### Network stalls

Three isolated loopback runs of 1,600 intervals each returned p99 gaps of 223.3, 155.6 and 76.5 ms. The worst gap was 297.3 ms. Every numbered snapshot arrived. The first two runs had maximum **sender** intervals of 269.7 and 176.6 ms. Repeating under the same conditions with timers around the race step and sends produced maximum client gaps of 57.0, 55.0 and 97.4 ms. A control experiment removed game processing, sent fixed text to the same eight sockets and still saw a maximum gap of 132.0 ms across four runs. The full simulation also contributed to overruns. Script timings on this host varied even between adjacent bursts. `node scripts/network.mjs --isolated` now reports main-thread CPU and idle time alongside the longest sender interval on supported Node versions.

For rooms of at least three people, the server encodes each snapshot as UTF-8 once per negotiated format. Text opcodes, receipts, backpressure and private transmissions are preserved. `node scripts/fanout-perf.mjs 8` alternates 16 pairs of 600-snapshot bursts and checks every byte and opcode on eight real WebSockets. Median sender CPU µs per snapshot in four runs changed from 53.25 → 39.82, 57.61 → 46.65, 46.65 → 39.96 and 49.76 → 33.34. The shared buffer was faster in 58 of 64 pairs. Two sockets measured 13.02 → 13.33 and three 28.98 → 23.12, hence the threshold. This isolates encoding and socket submission. It cannot eliminate pauses elsewhere or predict internet transit.

Across the next three real-time runs, all 4,800 intervals were accounted for. Mean intervals were 50.2, 50.0 and 50.0 ms. The 99th percentiles were 152.2, 132.5 and 165.4 ms. The single longest interval reached 350.8 ms, so the smaller send cost alone did **not** resolve the long gaps.

## December 28 · 17:00 UTC · road surfaces

The three 658 × 394 software runs used the same Chromium 156, default adaptive setting and 12 timed frames per track. These are CPU rasterizer diagnostics with synchronous readback. They cannot establish how fast a phone or discrete GPU runs the game.

| Circuit | Calls | Triangles | Submit ms | Synchronous completion ms |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido | 231 | 267,292 | 9.35 | 381.05 |
| Caldera Run | 256 | 360,878 | 11.15 | 688.65 |
| Nami Crossing | 239 | 297,744 | 15.00 | 789.15 |

The Nami asphalt scan went from 1,001,826 to 201,302 bytes. Two 512² data maps replace two 1024² maps. That saves 8 MiB of RGBA8 storage including mip levels. The colour tile is now 192², matching the canvas stamp. The ten district surfaces together grew by 71,926 encoded bytes and kept their texture dimensions. Each circuit loads only the materials it uses.

The updated shader samples the packed bed once for occlusion, roughness and steel content. One sample of the drainage map supplies roughness, water coverage and both clearcoat inputs. The five Nami camera views at 108, 522, 545, 2355 and 2378 m were identical in paired 920 × 518 captures before and after sharing samples, separately on WebGL and WebGPU. Three alternating software trials per WebGL version gave median synchronous times of 666.60 and 663.10 ms. These ranges overlap. There is no reliable speed difference in that test. The automated fragment test checks for redundant reads.

Nine simulation workloads used 14.45–26.87 μs per tick. Forecasting took 57.5–66.5 μs per frame at 120 ms simulated round trip. Three isolated tests with eight loopback clients accounted for all 4,800 intervals. The mean was 50.0 ms each time with p99 gaps of 95.3, 87.0 and 61.9 ms. The largest gap was 109.7 ms. The server sent 28.0–30.4 kB/s of JSON per player.

## December 28 · 19:00 UTC · rival geometry

The performance run started with the five models at [e6796f7](https://github.com/cktang88/racing-game/commit/e6796f7). This isolates packing from subsequent changes to body shapes. The two optional index files share the vertex buffers already in the garage. Larger wings and lamp cutouts increase their cost as well as that of the player car.

| Mesh indices | Uncompressed bytes | Brotli bytes | Gzip bytes |
| --- | ---: | ---: | ---: |
| Distant, before | 128,517 | 29,991 | 31,681 |
| Distant, repacked | 77,064 | 28,916 | 29,648 |
| Approaching, before | 403,080 | 110,741 | 129,879 |
| Approaching, repacked | 254,834 | 103,949 | 110,973 |

We tested literal deltas, tables of frequent triangle patterns and repeated edges, then compared the representations returned by [the game server](../server/encoding.js). A 64-entry table plus 64 short edge codes saved 37.6% uncompressed, 5.6% with Brotli and 13.0% with gzip across both files. A larger table made the uncompressed file smaller again but cost more with both server encodings. Median decode times on the shared CPU over 100 samples were 0.95 ms for the smaller file and 3.26 ms for the larger one. Both decode once on load.

Run `node scripts/bake-distance.mjs` to produce both files. Every single index from the simplifier must round-trip exactly. The two old files also decoded to byte-identical index arrays when repacked. The [loader](../client/traffic-data.js) checks the version, table, bounds and surface checksums. An unavailable asset or a stale surface leaves the original mesh in use. [Packing tests](../test/traffic-pack.test.js) include truncated tables, disconnected triangles, both ends of the 16-bit index range and invalid edge references.

After the first Vespro body change the two files totalled 339,255 bytes. Across the three test scenes the player car added 6,504 triangles and zero draw calls. The 658 × 394 software run submitted 231, 256 and 239 calls per frame. Median submission times were 12.0, 14.3 and 15.0 ms. The shared SwiftShader adapter took 526–1,306 ms to finish a frame. Use the native GPU run for frame-rate comparisons.

Nine shared-CPU simulation cases used 22.34–47.45 μs per tick. The prediction test took 93.3–102.1 μs per frame. Three loopback runs with eight clients averaged 50.0–50.2 ms between updates, with 95th percentiles of 56.5–60.3 ms. The 99th percentile reached 98.6 ms in the busiest run. These were concurrent with other QA and do not measure internet latency.

## Interacting with the garage during loading

Run `RACE_URL=http://127.0.0.1:3891 node scripts/responsive.mjs` against a production server at that address. The test opens the garage, opens model selection and selects three different cars while sampling keyboard input. The preview worker builds cars away from the UI thread. Scene construction yields between batches, GPU work waits for the previous upload and menu rendering backs off during active input.

In a 960 × 540 headless Chromium software-rendering run, 95th percentile key delay during interaction dropped from 4,084 to 288 ms and the peak from 4,833 to 384 ms. The revised run captured 35 samples and completed all five actions. A 533 ms main-thread task still occurred. This measures input latency on one machine. Rendering the next frame and finishing the initial load can each take longer.

## Car shadows at reduced resolution

![Costa Lido chase crops with contact alone on the left and sun projection added on the right](racing/field/car-sun.jpg)

Compare the open road to the right of the rear quarter at 2,016 m in the top row. The same world-space sun casts across the left lane after the change in heading at 1,270 m in the bottom row. These are 712 × 238 crops of 800 × 450 WebGL frames at 40 m/s. The left column keeps the existing soft chassis occlusion and tyre patches. The right column adds the [road projection](../client/car-sun.js).

When adaptive resolution disables the shadow map, all eight cars share one draw and at most 1,152 triangles. The renderer projects the shell, roof and wheel outlines along the stage light onto the road grade. It samples each section of the shadow on the spline, clips at junctions and ramp edges, and separates the silhouette from the tyres during jumps. On high settings the real shadow map handles the complete vehicle, including aero parts, and the projection switches off.

The fill estimate uses the hemisphere light, environment intensity and the coarsest upward and downward faces of the existing [street lighting probes](../client/road-light.js). A brighter road relative to the overhead light softens the shadow. This approximates local indirect light between capture stations. It cannot track every overhanging branch or project onto surrounding walls. There is no second light pass or extra texture upload.

Reproduce the two columns with Chromium and compare matching stations.

```sh
TRACK=lido SHADOW=contact OUT=/tmp/contact node scripts/spire-tour.mjs 2016 1270
TRACK=lido SHADOW=road OUT=/tmp/road node scripts/spire-tour.mjs 2016 1270
node --test test/car-sun.test.js test/flight-shadow.test.js test/road-light.test.js
```

## Adaptive race passes

The chase camera can reuse shorter index lists when the geometric deviation on the followed car is below a pixel. This preserves the full paint, glass, wheel movement and decals. Compact rivals also use fewer ribbons around the exhaust jets. Opaque body panels write depth ahead of the road to reduce overdraw.

Auto and Performance use single-sample HDR during WebGL races. Below 70% scale the renderer combines edge filtering and directional blur in a three-sample pass. This keeps the centre sharp while softening the shoulders. It can leave more visible stair steps on small moving details. The full film pass remains available on Maximum. Four consecutive hardware frames above 62.5 ms activate the lower settings early. On phones the racing scene is fixed at the pixel count of 720p. HUD elements keep their independent resolution.

Software WebGL starts at the existing 165,000 pixel floor, uses the short filter immediately and retains mipmapping with single-width texture filtering. Measurements below include the [road, flags and siege visibility changes](bellfort-detail.md#siege-rendering-cost). Each run used Chromium 156, SwiftShader, eight cars and the same camera path as the baseline at `624640c`. The timing includes synchronous readback. Changing the internal drawing size accounts for part of the improvement.

| Course and viewport | Buffer before → after | Triangles before → after | Median frame time | Throughput |
| --- | --- | --- | --- | --- |
| Bellfort 1,100 m, phone | 749 × 346 → 596 × 276 | 354,369 → 175,297 | 475.05 → 245.75 ms | 1.93× |
| Bellfort 1,100 m, desktop | 658 × 394 → 524 × 314 | 354,831 → 167,948 | 468.10 → 281.50 ms | 1.66× |
| Lido 1,270 m, phone | 749 × 346 → 596 × 276 | 435,138 → 358,942 | 612.70 → 310.10 ms | 1.98× |

The phone and desktop viewports are 844 × 390 and 1,024 × 614 CSS pixels. Shared CPU load affects timings. Hardware FPS and WebGPU speedups remain unmeasured.

```sh
PHONE=1 STATION=1100 FRAMES=12 node scripts/performance.mjs vale
STATION=1100 FRAMES=12 node scripts/performance.mjs vale
PHONE=1 STATION=1270 FRAMES=9 node scripts/performance.mjs lido
```

### Shadow and traffic follow-up

Mobile WebGL races in Adaptive or Performance now use a 1,024 × 1,024 sun map. Desktop WebGL switches to that budget below 90% scale. This cuts the depth target from 4.19 million texels to 1.05 million while keeping the same 48 m of road in sunlight. Stationary views, Maximum and WebGPU keep the 2,048 map. With the sun pass disabled, the renderer also stops drawing off-camera trackside props that only cast shadows.

A rival’s 13.4 cm plate disappears below 12 pixels per metre and returns at 14. The same hysteresis hides small door stickers below 9 pixels per metre and restores them at 11. The camera car always shows both. Full-body wraps stay visible throughout.

Repeating the Bellfort trial after these changes gave 192 and 190 draws, down from 203 and 201, at unchanged buffer sizes. The virtual CPU was slower on this run, at 290.35 and 319.50 ms. Compared with the original measurements, the two passes together gave a range of 1.64–1.93× on the phone viewport and 1.47–1.66× on desktop. These short runs cover the initial crowded view and include resolution changes. A live Adaptive race could already scale down to 165,000 pixels on slow software drivers. These measurements do not establish a sustained 2× improvement or measure the hardware shadow pass.

## Six-course loading and visibility pass

### Where loading stopped for too long

Run `node scripts/course-build-profile.mjs` for all courses or give IDs in selection order, for example `vale delta spire`. The script records elapsed time inside each call to the course builder in Chromium, giving the browser a turn after about 6 ms of work. A single call can cross that budget. It includes map retirement on changes and shares the session cache. The test doesn't draw frames or wait for every network request. CPU timers include interruptions by the browser and OS.

Three alternating runs per revision on shared virtual CPUs compared 910b3f5 with the geometry, road stencil and scene changes through 83724d5. The subsequent ramp plate and sign splits are outside this sample. Medians for the whole six-course sequence fell from **107 to 50 steps over 16 ms** and **27 to 8 over 50 ms**. Summed time inside builders fell from 10.30 to 8.11 seconds. These are medians of totals. Per-course medians need not add up to them.

| Course | Median longest step before → after, ms | Steps over 16 ms before → after | First pack triangles before → after |
| --- | ---: | ---: | ---: |
| Bellfort Vale | 175.5 → 125.2 | 34 → 8 | 249,619 → 248,149 |
| Via Imperia | 84.0 → 41.3 | 18 → 7 | 282,621 → 278,923 |
| Spire Pass | 222.1 → 59.5 | 19 → 9 | 226,776 → 204,437 |
| Nami | 218.4 → 77.6 | 18 → 11 | 255,950 → 248,404 |
| Caldera Run | 125.1 → 51.0 | 12 → 10 | 259,935 → 255,180 |
| Costa Lido | 72.1 → 74.6 | 8 → 7 | 177,699 → 174,447 |

The final column comes from a separate `FRAMES=4 node scripts/performance.mjs vale delta spire nami caldera lido` check with eight cars, SwiftShader and the same 524 × 314 drawing buffer. Draw counts stayed level or fell by one. Frame completion times varied in both directions under concurrent load. There is no reliable sustained FPS measurement here. Lido's longest step still needs attention, and a contended Bellfort run hit 471 ms. The remaining stalls include browser image and canvas work. Check cold starts on phones before setting a device budget.

### What changed

- Terrain generation, lighting, vertex normals, sign painting, crowds, launch ramps and visibility tables now yield between smaller jobs. Switching courses detaches the old group immediately and disposes its assets in batches.
- Completed road stencils and ramp pixels can be reused across courses. Each stage gets fresh Three.js texture objects. WebGL warmup checks distinct materials, including hidden effects, then limits uploads to 12 images or 4 million texels per slice. A larger texture gets a slice of its own.
- Visibility tests reject bounds of whole spans before testing individual cells. Shorter road cells and bridge clusters reduce submitted geometry without splitting each cell into its own draw. A 50 m sampling of the Spire crossing reduced mean bridge triangles from 22,740 to 6,231. Pending edits survive skipped draws. WebGPU skips unchanged instance matrices, colours and flags. Adaptive resolution now sets the drawing buffer once per change.

### Shared course scans

Run `node scripts/course-scans.mjs` after `npm ci` to build all six scenes on the CPU. Add course IDs such as `spire delta` to narrow the run. For the baseline, copy the script into `scripts/` in a checkout of `6edae9c`. Both runs use the modest-device filter settings and synthetic images. Each cell shows the change for regular materials first and software materials second.

| Course | TextureLoader calls before → after | Texture views | Sources after | WebGL keys after |
| --- | --- | --- | --- | --- |
| Spire Pass | 58 → 44 / 31 → 25 | 54 / 27 | 40 / 21 | 42 / 21 |
| Via Imperia | 69 → 55 / 43 → 30 | 55 / 29 | 51 / 26 | 53 / 26 |
| Caldera Run | 66 → 60 / 43 → 40 | 62 / 39 | 56 / 36 | 56 / 36 |
| Costa Lido | 50 → 48 / 30 → 29 | 47 / 27 | 45 / 26 | 45 / 26 |
| Bellfort Vale | 48 → 47 / 28 → 27 | 44 / 24 | 43 / 23 | 43 / 23 |
| Nami Crossing | 25 → 25 / 24 → 24 | 22 / 21 | 22 / 21 | 22 / 21 |

Calls include inputs used to paint other textures. The number of texture views bound to materials, uniforms and the environment stayed constant. Each had a distinct image source and cache key in the baseline. They now share full-size pixels while keeping their own UV transforms and filtering. Via Imperia also skips ten unused coastal scans.

The last column counts compatible source and sampler combinations using Three.js r188’s WebGL cache key. It estimates potential upload reuse. WebGPU still allocates per texture view. Measuring network transfers, GPU memory, loading time and frame rate requires a separate browser run.

### Browser uploads

The [WebGL probe](../scripts/scan-uploads.mjs) holds back the full images named by each circuit’s starter bundle. It uploads the material and shader views that have preview pixels, lets the downloads complete, then uploads the **same views** again. This isolates the cost of upgrading scenery. The table excludes maps without a preview, cars, frame buffers and driver overhead.

| Circuit | Preview views in both builds | Full allocations before → after | Full storage in MiB before → after |
| --- | ---: | ---: | ---: |
| Spire Pass | 47 | 47 → 35 | 138.58 → 104.92 |
| Via Imperia | 50 | 50 → 48 | 141.42 → 138.75 |
| Caldera Run | 62 | 62 → 56 | 151.92 → 134.25 |
| Costa Lido | 47 | 47 → 45 | 132.39 → 129.72 |
| Bellfort Vale | 44 | 44 → 43 | 120.89 → 119.56 |
| Nami Crossing | 22 | 22 → 22 | 61.80 → 61.80 |

These runs used Chromium 156 with SwiftShader and the regular WebGL materials at Performance filtering. The control used `1c10c3c`. The second build added `3d35cb1` and `a792181` to the same checkout. All 272 views upgraded to full images. In a separate check, the JPEG output of 17 matched chase views across all six circuits was byte-for-byte identical. WebGL reported no errors and all probe texture counts fell to zero after switching courses.

The probe counts `texStorage2D` calls and sums the requested RGBA8 and sRGB8 alpha pixels at every mip level, at four bytes per pixel. The numbers describe storage requested by the application. Resident device memory and race frame time need their own measurements.

To repeat, run the following command from each checkout after installing dependencies. Use the [probe at `3967aca`](https://github.com/cktang88/racing-game/blob/3967aca/scripts/scan-uploads.mjs) with these revisions, which share the original three preview bundles.

```sh
node scripts/scan-uploads.mjs spire delta caldera lido vale nami
```

### First images and reflections

One high-priority request brings in the [starter images](../public/first) needed by the selected circuit. The [baker](../scripts/bake-starters.mjs) builds that scene and collects the actual image keys, including transparent cutouts. An older three-pack layout left seven Spire scans and two Roman scans waiting for full downloads. The new packs include the missing images and omit scans used only by another circuit.

| Circuit | Shared JSON, bytes | Current JSON, bytes | Post-build wait with every full image blocked |
| --- | ---: | ---: | ---: |
| Costa Lido | 283,456 | 217,721 | 246 ms |
| Caldera Run | 290,427 | 231,213 | 338 ms |
| Nami Crossing | 240,597 | 239,350 | 462 ms |
| Spire Pass | 290,427 | 139,513 | 483 ms |
| Via Imperia | 283,456 | 231,010 | 420 ms |
| Bellfort Vale | 283,456 | 191,006 | 506 ms |

These are file sizes before HTTP compression. The last column records one Chromium 156 run per circuit, using the software material path on one CPU core while other captures ran. A test held back all full WebP, PNG and JPEG responses, allowed the starter JSON and polled `stage.pending` every 10 ms after synchronous scene construction. The measurement excludes scene construction, shader compilation and rendering. The earlier Spire and Rome packs both reached the 3,200 ms timeout. With a complete set of road textures alone, Rome still reached that timeout waiting for reflections.

Software rendering uses six faces at six roughness levels from the [lighting atlas](../client/probe.js). The starter reduces the three largest levels to 48 pixels per face and keeps the smaller three at their original sizes. The loader expands the strips to the usual dimensions so the full image can sharpen the same texture. Spire uses its sunset panorama directly. Together the four full-resolution atlases for Lido, Nami, Caldera and the garage shrank from 2,439,782 to 1,055,518 bytes. The lossless WebP bake verifies the decoded RGBA bytes against the original readback.

After changing a panorama, regenerate the relevant lighting atlas first. The offline encoder needs ImageMagick 7 with WebP support. After a material or scene change the starter command alone updates the image lists. Omit the course IDs to regenerate all six.

```sh
node scripts/bake-light.mjs lido
node scripts/bake-starters.mjs lido delta vale
npm run test:stream
npm run test:stream -- --software
```

Both streaming checks withhold the full images until every required preview is usable. They then fail one village request. The software test also drops Bellfort’s final reflection file and checks that the preview stays bound.

### Related code reviewed

- [FastRender performance catalogue](https://github.com/cktang88/fastrender/blob/faad29325a1677cc6bd1e8c21554765624d02094/.claude/skills/three-game-perf/references/fix-catalogue.md) and [instance bounds patch](https://github.com/cktang88/fastrender/blob/faad29325a1677cc6bd1e8c21554765624d02094/patches/3d-world-objects-0003-instance-cull-hints.patch) informed the instance and visibility work. The game still runs on stock Three.js in the browser.
- 3d-fps [BatchDraws](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/render/BatchDraws.js), [Occlusion](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/render/Occlusion.js), [BakeCache](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/render/BakeCache.js) and [ShadowCache](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/src/render/ShadowCache.js) informed the clustered geometry and reuse decisions. The racer conservatively retains nearby shadow casters. Point-sampled occlusion can hide visible parts of a long bridge or a rival at a blind corner, so these updates use frustum and distance tests.
- [England RPG streaming](https://github.com/cktang88/englandrpg/blob/2d4a622644ac2e38969aa01e5fb52654dc294978/src/viewer/stream.rs) separates geometry preparation from paced GPU transfers. Browser warmup now has a transfer budget independent of JavaScript time.

### Earlier Bellfort baseline

A back-to-back check at 1,100 m with 12 samples, comparing 624640c and 910b3f5, measured 617.55 → 298.20 ms per completed frame on desktop and 611.05 → 313.90 ms on the phone viewport. This included smaller buffers (658 × 394 → 524 × 314 and 749 × 346 → 596 × 276). Both runs used software rendering. The two ratios of 2.07× and 1.95× describe just this view and include the resolution change.
