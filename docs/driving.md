# Driver’s guide

[Back to Turbolido](../README.md) · [Watch a replay](#watch-the-pass) · [Choose a car and power](#pick-a-car)

## Drive

**Single player** runs locally against seven rivals. Start on Tour or pick Sport, Pro or Legend for a faster field.

- **1 lap sprint** takes one lap on any circuit. It has its own best time. The finish counts towards your races, wins, podiums and passes. Your fastest lap and race time from full races stay separate.
- **Full race** uses the regular two, three or four laps. After either type of race, retry to beat your time or choose **Next circuit** to keep your car, difficulty and race length on a different course. The circuit list wraps from Bellfort Vale to Costa Lido.
- **World series** scores six full races. A standalone race leaves your saved series ready to continue.

**Pause** with Esc, Start or the pause button. If you pause during a solo start, the grid keeps loading and the countdown waits for you. Closing Settings or How to race returns to Pause. After the start, Resume gives you two seconds to get ready. Use the accelerator, brake, steering, drift or boost to resume immediately. A restart retries the same rival tactics. Finish a race and come back for a fresh set of racing lines, fork choices and boost timings.

**Racing the field.** Rivals use the same cars, boost costs and weapons as you. Only people get catch-up assistance. Difficulty sets each rival’s base pace before the start. Even on Legend, a driver can misjudge a braking point or stay wide for a few beats. Watch for an open inside lane. A rival aiming a Bolt reacts to your last position, so change lanes late to dodge its final straight run.

**Quick race** waits up to five seconds for other drivers. Bots fill the remaining seats. The host can start immediately. **Multiplayer → Create room** opens a private lobby. Click the five-character code to copy an invite, or have friends enter the code on the same server. Switch **Bots** off next to the code to leave unused seats empty. With bots on, select one in the driver list to change its level. Every bot has its own level and starts on Sport. Only the host can change these in the lobby. The choices last for rematches. A disconnected driver still gets a temporary stand-in. Invite links prefill the join field. A race already in progress is closed to new drivers.

| Action | Default keyboard |
| --- | --- |
| Steer | A / D or ← / → |
| Hold to accelerate, release to coast | W or ↑ |
| Brake | S or ↓ |
| Drift into a bend | Hold Space and steer, then release once charged |
| Spend boost | Hold Shift |
| Use the current pickup | E or Enter |
| Activate Shiftgate when equipped | Q, controller Y or tap its badge |
| Pause solo or open the leave prompt | Esc |

Steer into bends. The game estimates a racing line from the shape of the road ahead. While you turn into a corner, it can ease the turn if you’re about to cut too far inside or tighten it if you’re running wide. It leaves the steering alone when you release the controls, countersteer or choose a fork.

Catch-up assistance is for people only. Bots, including a stand-in for a disconnected driver, never get it. It scales with position and a weighted gap. Distance behind the leader counts for 80%, position for 15% and the gap to the next driver for 5%. This lets two trailing drivers catch up together. Assistance starts once the leader travels 80 m. The position contribution ramps up between 12 and 50 m behind the leader. Each distance contribution fades to zero within 12 m of that driver. The leader contribution reaches full strength at 350 m and the next-driver contribution at 140 m. Between 350 and 500 m behind the leader, the next-driver contribution ramps up to its full 5% even in a tight pack. Last place gets the full speed allowance by 500 m. From 500 to 1,500 m behind the leader, the weighted result smoothly approaches full assistance for everyone trailing that far. A finished rival counts at the finish line. Maximum assistance allows up to 20% extra speed on clear straights under gas, manual boost or Turbo and up to 15% more acceleration. As you approach a turn the game [tapers the extra speed](recovery.md) to preserve grip, then restores it on exit.

| Gap to first | Maximum steering correction in last place | What changes |
| --- | --- | --- |
| 500 m | 20% | Rough ground, wall rubs, obstacles and weapons cost less speed. |
| 750 m | 35% | Stronger correction helps you hold the racing line. |
| 1 km or more | 50% | Steer into a bend at speed to drift automatically. Straighten up to release your burst. |

The steering correction scales smoothly between these distances. You can take over an automatic drift by holding Drift and releasing it when you want the burst. Braking cancels the slide. Auto-drift never supplies steering or throttle.

Players get a smooth penalty reduction based on distance behind first place. It starts at zero through 400 m, reaches 40% at 700 m and caps at 80% from 1 km onward. This covers rough ground, wall and ramp scrapes, obstacle strikes, weapon knockback, lost Turbo time, boost theft and hit and crash durations. Car contact still separates both vehicles. Rear-end protection only returns enough speed to match the other driver. Ordinary braking and going too fast into a corner still cost time.

**Read the speedometer.** An amber speed readout and a surface name followed by **Slowing** mean the ground is costing speed. Mudlark keeps full grip on loose terrain. A red marker shows which side is rubbing. Look for **Bank**, **Sand**, **Rocks**, **Fence**, **Ramp** or **Wall** beside **speed loss**. If the contact continues, follow **Steer left** or **Steer right**. A soft bank kicks up dirt on the loaded side. Metal throws red-orange sparks. During a clean drift, look for cyan, violet and finally multicoloured sparks from the rear tyres.

| Skimming the left bank | Charged drift |
| --- | --- |
| ![Soil and clods lift from the left rear tyre under the redwoods](racing/feedback/rail.jpg) | ![Prismatic sparks on both rear wheels](racing/feedback/charged.jpg) |

Compare the four stages in [sunlight on Spire Pass](racing/feedback/spire.jpg) and [rain at Nami Crossing](racing/feedback/nami.jpg). A hard hit gives the chase camera a brief kick. Reduced Motion turns off the kick and the extra grinding debris.

[Three-driver comparison](racing/feedback/field.csv) uses the same car and power, both starting orders and every circuit. Run `node scripts/recovery-field.mjs` to repeat it. The strongest scripted driver won 12 of 12, with a median lead of 15.8 seconds over second place. In a separate eight-car Tour test, holding gas without steering finished last every time, 25.1 to 46.1 seconds behind the steered run.

Cruise is the car’s base speed. Gas adds 2.61 m/s, manual boost adds the model’s boost speed, and Turbo adds overdrive. On a clean straight the Vespro GT goes from 171 to 206 km/h under gas and from 236 to 251 km/h with gas and manual boost at full assistance.

**Top speed.** Turbo speed is the most a car can do. Strips, ramps and catch-up get you there sooner but never past it. Only Pack Leader and Tempo add their extra speed on top. That is 251 km/h for the Vespro GT, 285 for the Falco S, 252 for the Sirena R, 242 for the Brina RS, 266 for the Nivale E, 277 for the Ruggito 440, 241 for the Corsa T24 and 252 for the Aster LM. At the limit a strip still pays its free boost and reads **Top speed**. Free boost never banks more than four seconds. Releasing both controls still lets the car coast to a stop. Corners, hits and wall contact still cost speed. The leader gets no catch-up bonus. A stand-in taking over a car keeps the same catch-up allowance.

**Steering with keys.** A quick tap makes a small correction, about a third less than it used to. Hold the key and the wheel reaches the same full lock within half a second. Analog sticks are unchanged.

On a standard controller, steer with the left stick or D-pad. Hold RT to accelerate and LT to brake. Boost with A, drift with X and use an item with B or either bumper. Start opens the race menu.

**Settings → Auto-accelerate** holds the gas for you, on keyboard, controller and touch. It lets go while you brake and when a menu is open. It is off by default.

In **Settings → Edit race keys**, select an action and press a letter, number, Space or Shift. Press a key twice to swap assignments. Esc cancels a change. Both Shift keys share one action. Arrow keys and Enter remain available. Your layout stays on this device. Garage and replay shortcuts stay the same.

**Practice the first corner.** Choose **Single player → Drift tutorial**. Hold Gas, then use Boost on the starting straight. Release Boost at the orange cue and keep Gas down. Steer right when prompted, add Drift and hold both until the next orange cue. Release the turn and Drift, then keep accelerating to use your free burst. On a phone, use the [two-thumb sequence](mobile-controls.md#drift-tutorial). If you lose a control, the lesson waits where you left off. A restart or exit leaves your saved series and track selection intact.

At 60 km/h or more, release the brake, turn into the bend and hold **Space**, gamepad **X** or touch **Drift**. The center gauge shows drift progress, stored boost and the free boost time you would gain by releasing now. If you see **Move inside**, bring the car back onto the racing surface before releasing. If you hit the outside edge without drifting, look for a reminder before the next bend. When **Drift ready** appears, release Drift or straighten for a burst or keep sliding to build a longer burst. The tyre sparks build from cyan to violet and split into a rainbow near full charge. With reduced motion, follow the same gauge without the sparks. **Max drift** gives up to 1.65 s of free boost, or 2.44 s with Flow. The separate cyan **Boost ready** lamp means you can spend stored boost with Shift, A or Boost. It lights at 15% when you can start a manual burn. The number at release shows how much time was added to your current burst. In **Settings → Controls**, choose **Hold both** to pair Boost with Drift on the Boost key, gamepad A or the touch Boost button. **Tap both** keeps them held until the next tap so you can steer and use an item. Braking pauses both commands. Opening the race menu releases them. You can still drift separately without spending charge. Every binding uses the same racing rules.

When you finish an online race early, the camera follows another driver. Use the left and right arrow keys, tap the arrows or press the controller bumpers to switch cars. Your place and time stay on the left. During the last 30 seconds of the room timer, any driver still racing sees a countdown marked **Left**.

Hold **Gas** to accelerate on touchscreens. Release to coast or press Brake to stop faster. Touch anywhere on the left half to place the joystick. Drag sideways for fine corrections or out to the rim for a sharp turn. Lift to center the stick. Your right thumb can keep holding a pedal throughout the turn. The first tap or key press enables sound. Select the speaker to mute. Driver name, paint and garage selections are saved in local browser storage where available.

## Choose a circuit

Select the course photo on the home screen or in **Single player**. Use the arrow keys or D-pad to move between circuits, then press Enter or A to pick one. On a phone, scroll through the cards and tap a photo.

[![The six circuit cards with Nami Crossing selected, showing the route and a personal best](racing/field/circuit-picker.webp)](racing/field/circuit-picker.webp)

Each card shows the length of one lap and the three shortcuts in the order you reach them. After a solo finish, look beside **Shortcuts** for your best sprint and full-race times. In a multiplayer lobby the host sees the full race distance.

## Save and resume

**Move a save** — Choose the helmet by your name, then **Export save**. In another browser, on another device or in the offline edition, select the helmet on Home or Single player and choose **Load save**. Confirm the driver, car and next round before replacing your progress. This transfers the active build, four garage slots, circuit records, difficulty, titles and series. Pictures, controls, sound and connection details stay on the original device. An amber **!** means the browser could only keep progress in the current tab. Export before closing or reloading it.

**Two tabs** — If you load a different driver or finish competing versions of a series, the older copy stays playable in its tab. Look for the amber **!** and export that copy before leaving. You can reload to pick up the save that reached local storage, or load the exported copy to keep playing that series. A garage slot changed elsewhere shows its updated car before you can replace it.

## Work through the pack

**Holding a lead** — Accelerate on exits and keep clear of the rail. To catch a car, tuck into its wake to build charge, then change lanes and spend it. A manual burst takes 15% charge to start. A pad or jump gives extra speed while saving your tank. [See the race tests](race-pace.md).

**Blue boost strips** — Line up with the first cyan arrows and hold Gas or Boost. Keep your car centered and the brake released. The cyan meter under your speed shows the extra speed and free boost you’re earning. Cut across the strip or lift off and the meter stops building. Rejoining the same strip resumes your progress.

The strips run from 18 to 44 metres. Each powered metre earns up to 1 km/h and 0.075 seconds of free boost. A 20-metre run at 180 km/h earns **+20 km/h and 1.5 seconds**. Stay on blue for at least 40 metres and half a second for **+40 km/h and 3 seconds**, up to your Turbo speed. You can earn speed with Turbo already active. A longer existing boost timer is preserved. Yellow ramps still launch you over hazards.

**First lap on Costa Lido** — Move right for the first cyan boost strip. Take Bolt on the left, Shield in the middle or Mine on the right. Line up with the yellow ramp on the right to jump the mud. Save some boost for the exit.

Each [pickup row](pickup-review.md) offers three choices. There are eight rows per lap on the four-lap circuits, ten on Spire Pass and Bellfort Vale, and sixteen on Via Imperia. Choose a Bolt, Mine, Shield, Turbo, Pulse or High Jump by steering through its lane. You always end up holding the one you drove into. If you already hold a different item, it is swapped. Swaps do not trigger Magnet or Aegis. A successful Shield block also grants boost. Bolt displays a 130 m tracking range. Watch for **Aim** and a rival’s name before firing. Airborne cars, other routes and wide lane gaps can prevent a lock.

The server sends your official time at the flag. You can leave the room after your finish without losing it. If a substitute has to drive your car during the race, the room keeps your position and the result reads **AI relay**. That heat cannot change your personal records. A connection drop during the countdown or after the line has no effect on a clean record.

**Read the road.** The [illustrated guide](roadside.md) shows each circuit’s turn boards, shortcut arrows and obstacles. Count down **60 m** and **30 m** to tight turns with **LX** then **XXX** in Via Imperia, numbers in Nami or **two marks then one** elsewhere. Teal arrows give speed. Gold arrows mark a ramp. On the unmarked stretches the verge and wheel tracks show where the road bends.

**Watch for moving gates.** Follow the amber lights and keep right through Nami’s underpass. Red and gold diamonds show the path of a wagon on the older streets. On Via Imperia, stay left approaching the high crossing and right at the second wagon. On Bellfort Vale, stay left at the farm wagon and right at the market wagon. If you hit a moving barrier it breaks, costs you speed and leaves a nine-second opening behind you.

**Finish the round** — A sprint finishes after one lap. In a full race, complete four laps on Lido, Caldera or Nami, three on Spire Pass or Bellfort Vale, or two on Via Imperia. The countdown appears with 30 seconds to go. The race closes at six minutes. Unfinished drivers score zero championship points for the round.

## Watch the pass

Choose **Replay** on the results screen. Yellow marks indicate passes, swaps and the flag. Tall white marks show lap changes. Jump to a pass, switch sides and see who used boost, took the shortcut or got hit. The driver's power lights up when active. **Boost** draws from the tank and **Turbo** shows a free burn.

Gold diamonds mark three trackside scenes per lap at Bellfort and two on each other circuit. Press **T** or tap **Trackside** to go straight to the next one. Try **Lance strike** or **Return tilt** in Bellfort. The view cuts to the spectator rail as the horses close, follows the falling knight and returns to the car. Press **R** twice from normal speed to see the splinters at half speed. You can leave the rail early by dragging the timeline or switching drivers.

The diamonds belong to your car. Other drivers’ replays, missing sections of the recording and Reduced motion omit them. See [the trackside guide](course-action.md) for all thirteen scenes.

| Action | Keyboard |
| --- | --- |
| Play or pause | Space |
| Previous or next highlight | J / L |
| Next trackside scene | T |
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
| Vespro GT | Pack Leader | Within 10 m of another car, you go 20 km/h faster. |
| Falco S | Pursuit | If you are more than 10 m behind first place, your tank fills faster. |
| Sirena R | Flow | Earn extra charge and a longer burst on drift release. |
| Brina RS | Tempo | Use the wagon's high grip for clean corners and a higher speed limit. |
| Nivale E | Live Wire | Drive near a boosting rival to refill the electric fastback's large tank. |
| Ruggito 440 | Skyhook | Use short bursts on the straights. Land straight to stretch the V8's small tank. |
| Corsa T24 | Lodestone | Brake late into the pickup lane. Each pickup replenishes boost, even when you swap items. |
| Aster LM | Sentinel | Carry speed through a long bend. Take the second pickup before a crowded exit to earn a shield. |

**Garage → Model → Compare** puts two stock cars side by side. The left arrows select a reference. The right arrows change your car. Longer bars indicate more speed, boost time, grip, slide or charge. For acceleration, steering and braking they indicate a quicker response. Top speed assumes full throttle on level pavement. Boost time assumes 100% boost and no extra charge. Grip uses 100% as the neutral tyre multiplier. Vespro GT has 103% and Sirena R has 115%. Cyan highlights mark the best stock stats on the model screen. Steering measures time to reach 90% of requested input. Drift charge excludes passive recharge and driver powers.

Choose **Driver power** beside the car name or in the garage. Any car can equip any of the 12 powers. Highlight one with your mouse, arrow keys or D-pad to see how to trigger it, what it pays and how long it takes to recharge. On a touchscreen, tap once to inspect and again to equip. **Factory** switches back to the model’s standard power.

- For [rough shoulders](shoulders.md), **Mudlark** keeps grip on mud, sand and standing water. Cross cleanly above 100 km/h for more than 0.11 s to earn 1.5 s of boost and 15 charge on exit. Avoid grinding the rail.
- For a clean run, **Tempo** raises top speed by 15 km/h after four clean seconds above 120 km/h. It counts on top of Turbo too.
- In traffic, **Pack Leader** adds 20 km/h, even during Turbo. **Live Wire** steals a ride on the closest rival’s boost trail without draining their tank.
- For ramps, **Skyhook** adds up to 10 boost and a 1.5 s burst on landing. Aim the car down the road and settle the sideways slide before the wheels touch to stretch the burst to 2 s.
- For item play, **Lodestone** adds 15 boost with every pickup, swaps included. With an empty slot it also reaches items 3 m to the side.
- For contact, **Sentinel** grants a shield every second pickup. **Bullseye** rewards hitting a rival with a 2 s burst and up to 35 boost.

A burst from a power adds its full time to any free boost already running, up to four seconds in total.

**Shiftgate** is available on any car. Follow the next rival up to 30 m ahead on the same road. A cyan target appears when both cars are clear. Press Q, controller Y or the power badge and track their line for 0.8 s. The defender can dodge, shield or jump. The swap keeps both drivers' speed and inventory. The attacker gets 20 boost and a short exit burst. After 0.2 s of tracking you can recover up to 15 boost if the road gets blocked, another car cuts in or your target dodges clear of your starting lane or jumps. Breaking your own lock or hitting a shield pays nothing. The final 60 m are protected. Successful swaps recharge in 12 s.

**Garage → Model → Race builds** fits a complete car in one tap. **Pro Street** gives you the blower and staggered wheels on the Ruggito. Try **Group A** for a box-flared Corsa, **Le Mans** for the Aster, or **Open wheel** for a single-seater. **Undo** reverses the whole change. Your selected power stays in place. If you selected **Factory**, the new model supplies its own power.

Use **Chassis → Formula** with any model to change the body while keeping its performance. **Circuit** adds a splitter and diffuser and lowers the roofs on Brina and Nivale. **Hover** has four horizontal fans. Selecting **Wheels** changes to **Fans** and the same paint controls apply. Street, trike, six-wheel and raised chassis remain available. The model and power determine how the car drives. All chassis have the same collision width.

Select a part along the bottom to frame it, or drag the car to inspect it. **Tail** shows your name on cars with a plate. Change your name with the pencil at the top. Under **Livery**, use **Match** to fit the suggested body, wheel and vinyl colours. Change any colour, finish, sticker or part separately. Store up to four personal builds under **Saved**. [See the garage and reference photos](garage-studies.md).
