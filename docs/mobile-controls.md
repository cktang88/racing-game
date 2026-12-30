# Touch driving

**Drag to steer** appears during the countdown and the first five seconds of driving. It disappears under your thumb as you take control.

![Steering guide at the Costa Lido starting lights, with the Gas pedal on the right](racing/tutorial/steer.jpg)

**Touch anywhere on the left half** and drag sideways. The joystick appears under your thumb. Each new touch starts straight, even near the edge. The Shiftgate power button keeps its own tap target. A short drag makes a small correction. Move to the rim for a tight turn. Lift to stop steering and hide the stick. Only horizontal movement counts, so a diagonal swipe won’t change the throttle.

Hold the tall **Gas** pedal at the far right to accelerate. **Boost** is just to its upper left and **Drift** is to its lower left. The red brake and the round item trigger sit farther in. Slide the same thumb onto **Drift** while turning to charge a burst. Return it to **Gas** to release the drift while keeping the throttle down. Sliding from **Gas** onto **Boost** works the same way for stored boost. The optional **Tap both** setting keeps its toggle behavior. Starting a touch directly on **Drift** still works for a coasting drift.

**Slide onto Brake** to cut the throttle and brake without lifting your thumb. You can slide straight through Boost or Drift on the way. Slide back to Gas to accelerate.

![The red brake pedal is active and the throttle is released](racing/tutorial/brake.jpg)

Tap **Item** to fire the pickup pictured on the button.

The percentage is the boost remaining. The seconds on the drift readout show the extra free boost a clean release would earn. The driver can earn a burst even with an empty boost meter.

## Drift tutorial

Open **Single player → Drift tutorial** to practice with your current car. The lesson waits in place if you lift a thumb or need time to read. You can pause, restart or leave at any point.

| 1. On the straight, slide from Gas to Boost. Hold until the orange cue, then slide back to Gas. | 2. Keep Gas down. Drag right with your left thumb. Slide your right thumb onto Drift. |
| --- | --- |
| ![The Boost pedal lights up yellow](racing/tutorial/boost.jpg) | ![The Drift pedal lights up while the stick points right](racing/tutorial/drift.jpg) |
| **3. At the orange cue, lift your left thumb and slide from Drift back to Gas.** | **4. Hold Gas to feel the free burst. Check the seconds you earned.** |
| ![The drifting Sirena is ready for release](racing/tutorial/release.jpg) | ![End of the lesson](racing/tutorial/done.jpg) |

With **Tap both**, tap Boost once to start and again to stop. You can still hold the separate Drift pedal through the turn.

These captures show the WebGL game at 844 × 390 with touch emulation. Run `npm run test:training` to check the input sequence on desktop and in both phone orientations.

## Design references

* [GRID Autosport mobile features](https://www.feralinteractive.com/en/games/gridautosport/android-ios/features/) lists Arrow Touch alongside wheel and tilt controls. Our joystick uses the same progressive response as the [left stick on a standard gamepad](https://www.w3.org/TR/gamepad/#dfn-standard-gamepad). The first 12% of travel on either side of center stays neutral.
* [Pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) keeps the stick under the same thumb even when it slides past the rim. A second finger can operate the pedals independently.
* [GRID Legends mobile controls](https://www.feralinteractive.com/en/games/gridlegends/android-ios/features/#phone/screenshots/screen3) and [Feral's phone screenshot](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-3.jpg) show a left steering zone and translucent right pedals. The tachometer sits above the pedals. Compare the [chase view in rain](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-2.jpg) with the [cockpit layout](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-3.jpg). We kept the right side translucent and used a tall ribbed accelerator and a wide horizontal brake tread.
* [Android accessibility guidance on touch targets](https://support.google.com/accessibility/android/answer/7101858?hl=en) recommends 48 dp targets with 8 dp between them. The browser uses CSS pixels. At 844 × 390 Gas measures about 68 × 111 CSS px. Drift and Boost each measure 77 × 53 CSS px. The visible faces have rounded corners and the actual hitboxes are rectangles. The compact layout below 360 px high preserves at least 44 px on each axis in the tested viewports.

## Checking the controls

Run `node scripts/hud.mjs` with Chromium. The tests exercise two fingers steering and holding gas through a slide, release back to throttle, partial turns, full lock, reversing direction, interruption, shared buttons and canceling an active boost. The suite measures overlaps, label bounds, tap targets and safe insets. Run `npm run test:rematch` to check that the server receives partial steering, full lock and a return to neutral. Browser emulation cannot verify reach or comfort on every physical device.
