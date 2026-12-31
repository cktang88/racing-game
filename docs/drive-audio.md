# Driving audio

## From motion to sound

The displayed car, nearby cars and frame time feed the Web Audio graph through [the soundstage](../client/soundstage.js). Sound never changes the simulation. The network already provides all the required positions, velocities, steering, slip, surface, power, altitude and body data.

- [Drivetrain](../client/drive-audio.js) gives each car a different firing cycle, exhaust profile, shift schedule and load response. Road grade changes engine effort without changing speed or gear. Filtered noise varies the strength and pitch of individual pulses. A hover chassis replaces gear changes with opposing impellers. A narrow 399 Hz resonance in the recorded motor is cut once before looping. Its 59.5 ms tail overlap remains in place. The engine can run on synthesized pulses and intake while the recording fetches. If it arrives late, playback starts at the current requested speed.
- [Nearby cars](../client/field-audio.js) project wheel-line positions and relative velocities into the listener's frame. A three-voice pool ranks nearby engines using geometry and closing speed. A challenger must gain an audible advantage to displace one of the current voices. Each engine follows distance, stereo position and a bounded Doppler ratio. An actual crossing triggers the short pass accent. Small rank changes alone cannot fire it.
- [Road and air](../client/road-audio.js) vary tire noise with slip angle, braking, terrain and chassis. Moving air is quieter inside a tow. Ground contact fades in flight. The next touchdown uses descent speed to drive a pair of axle compressions and a spring rebound, or the pressure release from hover vanes. The mine on Red Vein adds short returns from the walls, with reduced reflections through Container Row.
- [Mix](../client/audio.js) keeps the cue bank, material contacts and continuous voices on the same soft-limited effects bus. An admitted cue can temporarily reduce the continuous layers. A finish softens the engine as the crowd comes forward. The score retains its separate volume control. The continuous graph disconnects after a stop and reuses its voice pool on resume.
- [Action cues](../client/cue-bank.js) trim quiet lead-ins on timing-sensitive sounds. A 4 ms gain ramp softens the cut and a short emphasis on selected attacks draws the ear. The finish reserves one of fourteen decoded voices for the crowd. Its level eases down after 1.4 s for the results screen.

## Hearing the course

The display team above Lido, the ore train over Caldera and the shuttle into Nami have their own [positional sounds](../client/track-audio.js). Sound generated three original mechanical recordings. Each was folded to mono, filtered, levelled and crossed into a six-second loop. The three loops have 200 ms of audio at each end to protect the cut when resampling. `Flypast.mp3` is 269,516 bytes in total. It loads when the driving graph starts. If decoding fails, gameplay, other effects and the soundtrack continue.

- On Costa Lido, the [formation](../client/formation.js) and the listener both move. Two iterations of travel time at 343 m/s put the roar behind the visible jets. Source and listener velocity change pitch as the jets cross the road. Reduced motion disables this pass.
- On Caldera, the pair of bogies under each hopper excites the trestle twice. The point of strongest resonance is above the road at 953 m.
- At Nami's elevated station the motor follows the [same acceleration and dwell times](../client/rail.js) as the two-car shuttle. The motor settles to a lower hum as the shuttle arrives.

One loop plays close to a landmark. Moving out of range, switching tracks or seeking cuts the old source after a 60 ms fade. The closest approaches get a gain ceiling of 0.68. Broad midrange boosts between 480 and 1,450 Hz made the sounds easier to identify on the mono fold-down. They share the engine dip when a warning plays. The stronger of two trial settings made the station motor resemble an overtaking rival. The lower setting kept its position beside the platform.

Run `node scripts/track-sound.mjs` to check a driver passing all three at 61 m/s in Chromium. The decoded loops at 44.1 and 48 kHz showed gaps of 0.0064–0.0108 full scale across the join. The left channel averaged 10.5 dB louder beside the jets and the right channel 8.4 dB louder at the station. The trestle registered within 1 dB between sides. The last second after disabling the display team was silent. The separate [motion checks](../test/track-audio.test.js) cover direction, throttle, distance across laps, axle timing and jumps.

## What changes under the tires

The [surface profiles](../client/deck-audio.js) reuse the renderer's exact district and shortcut boundaries. Timber gets a rapid double knock, steel has a brighter metallic ring, and the basin's damaged road adds loose aggregate under the floor. An irregular set of five stereo impacts repeats at road speed. A delayed copy reaches the rear axle after the time it takes the front wheels to travel one wheelbase. No extra audio nodes come and go at the seams. Shoulder, loose terrain, flight and hover suppress joint strikes.

On Costa Lido, hold a slide from the last steps before the cove onto the sand at 714 m. The high tire squeal gives way to a soft rush, then returns on the quay stones at 858 m. The [mixer](../client/road-audio.js) uses the [same contact check](../client/loose-bed.js) as the tire spray. On Spire’s forest cut the rush is lower and softer than on the logging road. Loose scree on the trestle throws sharp chips, while ash on Caldera’s steel span makes a low hiss.

**Rolling straight stays smooth.** Loose stones used to play constantly on every loose or paved surface. Caldera, Spire and Via Imperia are loose or stone almost end to end, so it sounded like endless static. In simulated 16-second drives, measured between 1 and 8 kHz, that layer fell from −30.1 to −49.4 dB on Caldera and from −32.1 to −54.0 dB on Spire. It now passes through a 1,100 Hz low-pass and only speaks up in slides, patches and on the verge. Joint knocks level off at about ten a second instead of turning into a buzz, and the wind is slightly softer. `npm run test:road-sound` fails if the crackle returns. The table below predates this change.

Run `npm run test:road-sound` for two-second offline Chromium renders of each surface, including the shortcut decks, at 24, 54 and 77 m/s. These are 48 kHz measurements of the isolated road and wind bus with identical noise and control inputs. The reference is Lido’s asphalt grid for dry roads and Nami’s for wet roads. Both hover and airborne renders matched their controls at the sample level. A separate check subtracts straight driving from drifting at 48 m/s on the same stretch to isolate each slide.

| Surface | RMS at 54 m/s, dBFS | Peak at 77 m/s, dBFS |
| --- | ---: | ---: |
| Asphalt | −34.9 | −20.9 |
| Wooden pier | −31.0 | −9.6 |
| Quay stones | −31.6 | −12.1 |
| Piazza cobbles | −31.3 | −12.5 |
| Basalt | −32.7 | −15.5 |
| Steel plates | −31.2 | −9.9 |
| Beach sand | −32.6 | −16.2 |
| Arena sand | −30.1 | −12.9 |
| Forest floor | −30.3 | −14.4 |
| Gravel | −28.5 | −11.8 |
| Shale | −29.4 | −13.1 |
| Cinder | −28.7 | −12.2 |
| Broken hardpan | −29.8 | −13.7 |
| Salt pan | −31.5 | −15.7 |
| Dock | −31.6 | −13.6 |
| Brick | −32.1 | −14.7 |
| Elevated road | −31.5 | −10.2 |

## Listening tests

Use stereo headphones for the first two tests. Then repeat in mono to check that useful events survive a narrow playback system.

1. Start a new session on each chassis. At the first beep, listen for a steady idle without a falling whistle. Launch into the first straight, lift the throttle and brake. Verify that hover thrust changes smoothly across speeds where the wheeled cars would shift.
2. Hold a center lane. Have a faster car pass on the right, then pass a slower car on the left. Compare the direction of approach and departure. Alongside at almost equal speed, neither car should repeatedly trigger a pass.
3. Enter a slide, drive off a ramp and land. Check for a quick release of tire scrub, clear air and one touchdown. Repeat through Caldera sand, Lido mud and Nami water. A hovercraft should keep a fan note without tire squeal.
4. Enter Red Vein Mine. Listen through the portals at 308 and 392 m. The reflections should be limited to the mine route. A weapon warning should remain audible under boost.
5. Pause and resume while airborne. Lose focus and return in a moving pack. Check that neither event invents a landing or boost. Mute all sound and zero the effects slider separately, then restore them.
6. Compare a pickup with the final lap signal in mono. The pickup rises once. The lap falls quickly, then rises. Check that the shield is distinct and the jump cue starts as the car leaves the ramp.
7. Cross the finish amid weapon fire and impacts. Listen for the crowd on both sides. As the results appear, the menu score should come through without a sudden cut in the stands.

## Development comparison

A scripted pass used a player at 48 m/s, a right-side rival at 63 m/s and a left-side rival at 30 m/s. The nearer channel led by 3.7 dB on the right and 2.9 dB on the left. Measurement windows covered 200 ms before and 150 ms after each crossing. In a separate 52 m/s cruise, the strongest ±20 Hz band fell from 62.4% in the original single-engine mix to 22.5% of the mono energy.

### Action cues

The table compares the driving mix at [c39c0ae](https://github.com/cktang88/racing-game/tree/c39c0ae) with the revised attacks. Values are median dB above or below the simultaneous background during the first 50 ms. Each pair uses the same driving inputs and score. The second render silences action cues while retaining their timing, the engine dips and material collisions. Subtracting the second render from the first estimates the cue contribution.

| Action | Count | Prior stereo | Revised stereo | Prior mono | Revised mono |
| --- | ---: | ---: | ---: | ---: | ---: |
| Jump | 4 | −20.4 | +0.6 | −18.2 | +2.6 |
| Shield | 3 | −8.9 | +0.6 | −8.3 | +1.8 |
| Lap | 2 | −11.8 | −0.1 | −5.7 | +4.0 |
| Pickup | 23 | −4.2 | +1.8 | −1.9 | +4.7 |
| Drift | 13 | −9.1 | −3.4 | −6.9 | −1.3 |
| Hop | 1 | −5.0 | −0.7 | −9.3 | +1.8 |
| Warning | 7 | −1.8 | −1.8 | +1.7 | +1.0 |

The mono comparison uses a 250–6,000 Hz bandpass. The count excludes nearby cue starts in the preceding 750 ms and following 70 ms. The small lap, shield and hop samples make these observations useful for tuning. A listening test on phone speakers is still worthwhile. In isolation the jump reached a quarter of its loudest 5 ms RMS block at 15 ms, down from 70 ms. The crowd gained 2.2 dB in mono at 0.5–1.4 s and fell by 3.2 dB at 3.2–4.0 s.

### Matched circuits

| Circuit | Result | Effects LUFS | Music LUFS | Mix LUFS | Mix true peak dBTP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 4 | −21.9 | −26.0 | −20.5 | −5.7 |
| Caldera Run | 1 | −21.4 | −26.4 | −20.2 | −5.2 |
| Nami Crossing | 3 | −21.1 | −26.0 | −19.9 | −5.3 |
| Costa Lido, precision | 1 | −19.8 | −25.8 | −18.8 | −5.4 |

The game ran on a 60 Hz scripted solo timeline with seven Sport rivals. Chromium rendered the effects in a 48 kHz stereo OfflineAudioContext. The mix adds the original production tracks at default volumes, aligned to the countdown. FFmpeg measured the driving interval with EBU R128. Nightshift started at 11.16 s. The recorded race mixes include the Paddock cue bank. Two deliberately excessive piles of contacts and cues at maximum volume reached a highest observed peak of −1.5 dBTP. The result describes these inputs and hardware-independent test renders. Physical speakers, Bluetooth latency and the final live media-element crossover need separate listening.

[Regression tests](../test/drive-audio.test.js) cover gear hysteresis, grade response, hover, stereo direction, route seams, bounded sources, suppressed duplicate passes and boost, landing resets, unavailable panning, a late engine decode and a first menu click before the graph is warm. [Cue tests](../test/cues.test.js) check cut boundaries, ramps and the crowd reserve.

## Runtime checks on the initial driving mix

Three nearby cars share a fixed pool. In a grid of eight drivers, steady driving used five oscillators and at most fourteen looping buffer sources including the contact bed. The dry run scheduled a synthetic 18 s moving pack at 60 Hz under Chromium. Four passes covered 48 kHz, 44.1 kHz with no stereo panner, a delayed motor decode and a failed motor fetch. All samples were finite.

- Menu sounds initialize on the first gesture. The racing graph and landing clips normally prepare between frames. If an active race arrives first, it initializes the graph once. The four gesture durations on this shared machine were 35.0, 5.3, 6.9, 2.8 ms. One intentional cold join without the motor recording took 19.9 ms on its first driving update.
- The median of the four mean JavaScript scheduling costs was 0.10 ms per update after the first frame. The four complete race renders measured 0.3–0.6 ms at the 95th percentile. These figures include operating system contention. The offline graph rendered at a median 12.2 times real time, with no graphics workload. Test on devices before setting a frame budget.
- A standalone Vite build of the audio entry added 7,549 gzipped bytes. This includes track helpers the full game already uses. The revised cues and engine response added a further 434 gzipped bytes. The impact worker was unchanged. The drive layers add no requests for external assets.

## Design references

- [Gran Turismo 7](https://www.playstation.com/en-us/games/gran-turismo-7/) describes identifying other cars by location. The stereo test checks the direction of overtakes on both sides.
- [Forza Horizon 5](https://www.playstation.com/en-us/games/forza-horizon-5/) describes terrain-dependent road feedback and mono playback. The three circuits are tested separately on each surface.
- [The Crew Motorfest](https://www.playstation.com/en-us/games/the-crew-motorfest/) documents alternatives to audio cues. Turbolido keeps visual warning and input feedback alongside the mix.
- [Pole Position Production](https://www.asoundeffect.com/car-sound-effects-recording/) explains recording a vehicle at different speeds with and without load. The web implementation approximates the response with one rebalanced recording, pulse synthesis and filtered intake.
- [Fuse Games audio interview](https://www.asoundeffect.com/star-wars-galactic-racer-game-audio/) describes controlled pass effects and giving a hover landing weight. The design here uses independent engine and pressure synthesis.

Only the written descriptions were consulted. The game ships no audio from those reference titles.

## Hearing the difference between two corners

A quick flick used to play exactly the same pin and flutter as a long clean arc. The server and solo simulation now report the seconds of thrust added at release. This takes account of Flow, an existing free burn and the cap. The replay stores the original award and turn direction. A quick release gives a short chirp, a stronger one raises the attack pitch and stretches the exhaust across the stereo field, and one second or more adds combustion. An existing burn that absorbs the new boost gets a quiet valve sound with no reward banner or rumble. Recent jumps and back-to-back releases leave more space in the mix.

On a 48 kHz Sport run with boost and drift held, the five releases from 41.78 to 48.17 seconds at Nami gave 1.350, 1.104, 0.793, 1.095 and 0.175 s of extra boost. The last short burst follows the lap time signal by just 0.17 s. With the same music and gain as the location checks, the measured excerpts were −19.9, −19.9 and −19.8 LUFS at Lido, Caldera and Nami. The loudest true peak was −5.0 dBTP. This comparison uses an offline audio render without the HUD's additional passive ability cue.

## Small speakers

The pickup recording originally favoured its right microphone by 15.7 dB and reverse favoured the left by 15.4 dB. Reducing the difference between channels for those two cuts, the impact arc and the combustion layer leaves the centre signal intact. Pickup and reverse now differ by 3.2 and 3.5 dB between channels at 48 kHz. The treatment runs once when the bank decodes. Panned traffic, the jet and the rail vehicles retain their spatial positions.

Filtering the first 150 ms of each collision to 340–5,800 Hz approximates a small speaker. At 48 kHz the original tyre strike lost 19.6 dB and the barrel lost 13.2 dB. Retaining a little more rubber slap and barrel resonance cuts the loss to 10.6 and 10.1 dB respectively. A no-gain drift no longer turns down the engine. These are offline and simulated listening checks.
