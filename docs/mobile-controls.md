# Touch driving

The left thumb steers. Start the right thumb on **Gas** to accelerate. Slide the same thumb onto **Drift** while turning to charge a burst. Return it to **Gas** to release the drift while keeping the throttle down. Sliding from **Gas** onto **Boost** works the same way for stored boost. The optional **Tap both** setting keeps its toggle behavior. Starting a touch directly on **Drift** still works for a coasting drift.

The percentage is the boost remaining. The seconds on the drift readout show the extra free boost a clean release would earn. The driver can earn a burst even with an empty boost meter.

## Design references

* [GRID Autosport mobile features](https://www.feralinteractive.com/en/games/gridautosport/android-ios/features/) lists Arrow Touch alongside wheel and tilt controls. We kept independent arrows, with thumb travel across their seam reversing the steering direction.
* [GRID Legends mobile controls](https://www.feralinteractive.com/en/games/gridlegends/android-ios/features/#phone/screenshots/screen3) and [Feral's phone screenshot](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-3.jpg) show a left steering zone and translucent right pedals. The tachometer sits above the pedals. We grouped the controls around each thumb, gave brake and gas different tread patterns and left a gap for the road.
* [Android accessibility guidance on touch targets](https://support.google.com/accessibility/android/answer/7101858?hl=en) recommends 48 dp targets with 8 dp between them. The browser uses CSS pixels. At 844 × 390 our main targets measure approximately 98 × 53 CSS px with 6 px gaps. The visible faces have rounded corners and the actual hitboxes are rectangles. The compact row on screens below 360 px high preserves at least 44 px on each axis in the tested viewports.

## Checking the controls

Run `node scripts/hud.mjs` with Chromium. The tests exercise two fingers steering and holding gas through a slide, release back to throttle, switching sides, interruption, shared buttons and canceling an active boost. The suite measures overlaps, label bounds, tap targets and safe insets. Browser emulation cannot verify reach or comfort on every physical device.
