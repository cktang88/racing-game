# Driving audio

## From motion to sound

The displayed car, nearby cars and frame time feed the Web Audio graph through [the soundstage](../client/soundstage.js). Sound never changes the simulation. The network already provides all the required positions, velocities, steering, slip, surface, power, altitude and body data.

- [Drivetrain](../client/drive-audio.js) gives each car a different firing cycle, exhaust profile, shift schedule and load response. A hover chassis replaces gear changes with opposing impellers. A narrow 399 Hz resonance in the recorded motor is cut once before looping. Its 59.5 ms tail overlap remains in place. The engine can run on synthesized pulses and intake while the recording fetches. If it arrives late, playback starts at the current requested speed.
- [Nearby cars](../client/field-audio.js) project wheel-line positions and relative velocities into the listener's frame. A three-voice pool ranks nearby engines using geometry and closing speed. A challenger must gain an audible advantage to displace one of the current voices. Each engine follows distance, stereo position and a bounded Doppler ratio. An actual crossing triggers the short pass accent. Small rank changes alone cannot fire it.
- [Road and air](../client/road-audio.js) vary tire noise with slip angle, braking, terrain and chassis. Moving air is quieter inside a tow. Ground contact fades in flight. The next touchdown uses descent speed to drive a pair of axle compressions and a spring rebound, or the pressure release from hover vanes. The mine on Red Vein adds short returns from the walls, with reduced reflections through Container Row.
- [Mix](../client/audio.js) keeps the cue bank, material contacts and continuous voices on the same soft-limited effects bus. An admitted cue can temporarily reduce the continuous layers. A finish softens the engine as the crowd comes forward. The score retains its separate volume control. The continuous graph disconnects after a stop and reuses its voice pool on resume.

## Listening tests

Use stereo headphones for the first two tests. Then repeat in mono to check that useful events survive a narrow playback system.

1. Start a new session on each chassis. At the first beep, listen for a steady idle without a falling whistle. Launch into the first straight, lift the throttle and brake. Verify that hover thrust changes smoothly across speeds where the wheeled cars would shift.
2. Hold a center lane. Have a faster car pass on the right, then pass a slower car on the left. Compare the direction of approach and departure. Alongside at almost equal speed, neither car should repeatedly trigger a pass.
3. Enter a slide, drive off a ramp and land. Check for a quick release of tire scrub, clear air and one touchdown. Repeat through Caldera sand, Lido mud and Nami water. A hovercraft should keep a fan note without tire squeal.
4. Enter Red Vein Mine. Listen through the portals at 308 and 392 m. The reflections should be limited to the mine route. A weapon warning should remain audible under boost.
5. Pause and resume while airborne. Lose focus and return in a moving pack. Check that neither event invents a landing or boost. Mute all sound and zero the effects slider separately, then restore them.

## Development comparison

A scripted pass used a player at 48 m/s, a right-side rival at 63 m/s and a left-side rival at 30 m/s. The nearer channel led by 4.0 dB on the right and 3.1 dB on the left. Measurement windows covered 200 ms before and 150 ms after each crossing. In a separate 52 m/s cruise the strongest ±20 Hz band fell from 62.4% to 30.1% of the energy of the mono mix. That wider spectrum reduced the original motor whistle.

| Circuit | Result | Effects LUFS | Music LUFS | Mix LUFS | Mix true peak dBTP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 4 | -22.0 | -26.0 | -20.5 | -6.1 |
| Caldera Run | 1 | -21.4 | -26.4 | -20.2 | -5.3 |
| Nami Crossing | 3 | -21.1 | -26.0 | -19.9 | -5.0 |
| Costa Lido, precision | 1 | -19.8 | -25.8 | -18.8 | -5.5 |

The game ran on a 60 Hz scripted solo timeline with seven Sport rivals. Chromium rendered the effects in a 48 kHz stereo OfflineAudioContext. The mix adds the original production tracks at default volumes, aligned to the countdown. FFmpeg measured the driving interval with EBU R128. Nightshift started at 11.16 s. The recorded race mixes include the Paddock cue bank. A deliberately excessive stack of contacts and cues with maximum gain reached -1.6 dBTP. The result describes these inputs and hardware-independent test renders. Physical speakers, Bluetooth latency and the final live media-element crossover need separate listening.

[Regression tests](../test/drive-audio.test.js) cover gear hysteresis, hover, stereo direction, route seams, bounded sources, suppressed duplicate passes and boost, landing resets, unavailable panning, a late engine decode and a first menu click before the graph is warm.

## Runtime checks

Three nearby cars share a fixed pool. In a grid of eight drivers, steady driving used five oscillators and at most fourteen looping buffer sources including the contact bed. The dry run scheduled a synthetic 18 s moving pack at 60 Hz under Chromium. Four passes covered 48 kHz, 44.1 kHz with no stereo panner, a delayed motor decode and a failed motor fetch. All samples were finite.

- Menu sounds initialize on the first gesture. The racing graph and landing clips normally prepare between frames. If an active race arrives first, it initializes the graph once. The four gesture durations on this shared machine were 35.0, 5.3, 6.9, 2.8 ms. One intentional cold join without the motor recording took 19.9 ms on its first driving update.
- The median of the four mean JavaScript scheduling costs was 0.10 ms per update after the first frame. The four complete race renders measured 0.3–0.6 ms at the 95th percentile. These figures include operating system contention. The offline graph rendered at a median 12.2 times real time, with no graphics workload. Test on devices before setting a frame budget.
- A standalone Vite build of the audio entry added 7,549 gzipped bytes. This includes track helpers the full game already uses. The impact worker was unchanged. The drive layers add no requests for external assets.

## Design references

- [Gran Turismo 7](https://www.playstation.com/en-us/games/gran-turismo-7/) describes identifying other cars by location. The stereo test checks the direction of overtakes on both sides.
- [Forza Horizon 5](https://www.playstation.com/en-us/games/forza-horizon-5/) describes terrain-dependent road feedback and mono playback. The three circuits are tested separately on each surface.
- [The Crew Motorfest](https://www.playstation.com/en-us/games/the-crew-motorfest/) documents alternatives to audio cues. Turbolido keeps visual warning and input feedback alongside the mix.
- [Pole Position Production](https://www.asoundeffect.com/car-sound-effects-recording/) explains recording a vehicle at different speeds with and without load. The web implementation approximates the response with one rebalanced recording, pulse synthesis and filtered intake.
- [Fuse Games audio interview](https://www.asoundeffect.com/star-wars-galactic-racer-game-audio/) describes controlled pass effects and giving a hover landing weight. The design here uses independent engine and pressure synthesis.

Only the written descriptions were consulted. The game ships no audio from those reference titles.
