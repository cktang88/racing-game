# Race audio review

## Source measurements

FFmpeg decoded the three stereo MP3s at 48 kHz. These are file levels before playback gain.

| Asset | Duration | Integrated loudness | True peak |
| --- | ---: | ---: | ---: |
| Lido-Days.mp3 | 48.00 s | −17.1 LUFS | −5.0 dBTP |
| Sunbreak.mp3 | 76.80 s | −12.1 LUFS | −0.8 dBTP |
| Cinder.mp3 | 89.60 s | −13.4 LUFS | −3.2 dBTP |
| Nightshift.mp3 | 89.30 s | −13.6 LUFS | −1.6 dBTP |
| motor.mp3 | 4.45 s | −15.9 LUFS | −7.9 dBTP |

To repeat the measurement from the repository root, run the following command for each file.

```sh
ffmpeg -hide_banner -i public/Sunbreak.mp3 -af ebur128=peak=true -f null -
```

## Fixes in client/audio.js

1. **Engine loop.** The engine recording ended far from its first sample, risking a tick every few seconds. A 59.5 ms raised-cosine crossfade blends the tail into the head once at decode time. The loop resumes immediately after that head. With decoded audio and the actual loop helper, the largest channel step across the join fell from 0.1248 to 0.0038 at 48 kHz and from 0.1302 to 0.0041 at 44.1 kHz, on a scale where 1 is full amplitude.
2. **Stacked effects.** Boost, tire noise and simultaneous impacts could sum with music above full scale. The effects bus now has unity gain through 0.4 amplitude, then rounds off to a maximum sample value of 0.599. Race music peaks around 0.210 at the current 0.23 volume. This leaves room for music without turning down ordinary engine sounds.
3. **Start signal.** Pads and jumps reused the starting beep. Separate cues now identify a pad sweep, a jump whoosh and a drift release. A successful outgoing hit gets a sharp confirmation while incoming damage retains its bass impact.

## Circuit score

The original Sound recordings use 48 kHz stereo masters. Cinder uses percussion breaks and a guitar lead for Caldera Run. Nightshift uses a breakbeat with a saxophone section for Nami Crossing. On the port the opening starts at 11.16 seconds so the lead can accompany the second lap. The long-race loop plays the whole recording. FFmpeg encoded the original stereo WAVs to variable-rate MP3 with libmp3lame at quality 2.

The client streams at most one menu and one race track. It warms the selected track in the lobby. Switching circuits releases the previous one. Web Audio gains crossfade on a screen change. Hiding the tab, muting or setting music to zero pauses both elements.

## Remaining listening checks

To match integrated levels, the nominal gains are 0.23 for Sunbreak, 0.267 for Cinder and 0.273 for Nightshift against 0.33 for Lido Days in the garage. The user volume multiplies these gains. Check pickup clarity on phone speakers during a crowded start.

Verification covered decoded samples, curve bounds and mocked Web Audio cue selection, reset and mute. Device playback, browser loop scheduling and the combined output's true peak remain unverified.

## Stereo effects

The Paddock bank contains 12 short cuts from four original Sound sessions. Ignition supplies the solenoid, combustion, wastegate and pressure sounds. Prism supplies glass, electricity and projectile effects. Slipstream supplies the launch and passing air. Victory supplies the finish-line crowd. The stereo master was trimmed to the transient, high-pass filtered per effect, faded at the boundaries and encoded as one 424 KiB variable-rate MP3.

After the first interaction, the browser decodes the bank once. Each event has an arrangement of one to three layers, plus a quiet synthetic attack. The synth stays at its original gain during download or if decoding fails. A jump, hop, drift release, pad, takeoff or turbo item suppresses the simultaneous ordinary boost burst. Boost taps inside 650 ms share the first ignition. The mixer reserves the alert for a separate synthesized channel and caps concurrent sampled voices at 14.

The first offline Chromium pass rendered 25 separate cues and a 69-second Caldera drive at 48 kHz. Mixing the latter over Cinder at 0.267 measured −18.6 LUFS and −5.8 dBTP. A six-second synthetic pileup stress test over the same music peaked at −2.2 dBTP. These checks preceded the final retrigger and pitch changes and the new continuous motors. They are specific to the test input and mix.
