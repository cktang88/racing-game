# Touch driving

**Touch anywhere on the left half** and drag sideways. The joystick appears under your thumb. Each new touch starts straight, even near the edge. The Shiftgate power button keeps its own tap target. A short drag makes a small correction. Move to the rim for a tight turn. Lift to stop steering and hide the stick. Only horizontal movement counts, so a diagonal swipe won’t change the throttle.

Hold the tall **Gas** pedal at the far right to accelerate. **Boost** is just to its upper left and **Drift** is to its lower left. The red brake and the round item trigger sit farther in. Slide the same thumb onto **Drift** while turning to charge a burst. Return it to **Gas** to release the drift while keeping the throttle down. Sliding from **Gas** onto **Boost** works the same way for stored boost. The optional **Tap both** setting keeps its toggle behavior. Starting a touch directly on **Drift** still works for a coasting drift.

Tap **Item** to fire the pickup pictured on the button.

The percentage is the boost remaining. The seconds on the drift readout show the extra free boost a clean release would earn. The driver can earn a burst even with an empty boost meter.

## Drift tutorial

Open **Single player → Drift tutorial** to practice with your current car. The game slows down for each input and holds the scene if you need more time. A missed slide returns you to the turn. You can pause, restart or leave at any point.

| Hold the turn and slide to Drift | Release both at the orange cue |
| --- | --- |
| ![The Drift pedal lights up yellow](racing/tutorial/drift.jpg) | ![The drifting Sirena earns a free burst](racing/tutorial/release.jpg) |

The release cue shows the free boost you would earn at that instant. The number can grow while the car is still sliding. At the next checkpoint the car moves to a straight and keeps its charge. Slide from Gas to Boost and watch the percentage drop.

| Use stored boost on the straight | Repeat or finish the lesson |
| --- | --- |
| ![Boost lights up and the stored charge remains available](racing/tutorial/boost.jpg) | ![End of the lesson](racing/tutorial/done.jpg) |

These captures show the WebGL release build at 844 × 390 with touch emulation. Run `npm run test:training` to check the same input sequence on desktop and in both phone orientations.

## Design references

* [GRID Autosport mobile features](https://www.feralinteractive.com/en/games/gridautosport/android-ios/features/) lists Arrow Touch alongside wheel and tilt controls. Our joystick uses the same progressive response as the [left stick on a standard gamepad](https://www.w3.org/TR/gamepad/#dfn-standard-gamepad). The first 12% of travel on either side of center stays neutral.
* [Pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) keeps the stick under the same thumb even when it slides past the rim. A second finger can operate the pedals independently.
* [GRID Legends mobile controls](https://www.feralinteractive.com/en/games/gridlegends/android-ios/features/#phone/screenshots/screen3) and [Feral's phone screenshot](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-3.jpg) show a left steering zone and translucent right pedals. The tachometer sits above the pedals. Compare the [chase view in rain](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-2.jpg) with the [cockpit layout](https://www.feralinteractive.com/minisite/gridlegends-mobile/images/features/screen-phone-3.jpg). We kept the right side translucent and used a tall ribbed accelerator and a wide horizontal brake tread.
* [Android accessibility guidance on touch targets](https://support.google.com/accessibility/android/answer/7101858?hl=en) recommends 48 dp targets with 8 dp between them. The browser uses CSS pixels. At 844 × 390 Gas measures about 68 × 111 CSS px. Drift and Boost each measure 77 × 53 CSS px. The visible faces have rounded corners and the actual hitboxes are rectangles. The compact layout below 360 px high preserves at least 44 px on each axis in the tested viewports.

## Checking the controls

Run `node scripts/hud.mjs` with Chromium. The tests exercise two fingers steering and holding gas through a slide, release back to throttle, partial turns, full lock, reversing direction, interruption, shared buttons and canceling an active boost. The suite measures overlaps, label bounds, tap targets and safe insets. Run `npm run test:rematch` to check that the server receives partial steering, full lock and a return to neutral. Browser emulation cannot verify reach or comfort on every physical device.
