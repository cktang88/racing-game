# Race audio review

## Source measurements

FFmpeg decoded the three stereo MP3s at 48 kHz. These are file levels before playback gain.

| Asset | Duration | Integrated loudness | True peak |
| --- | ---: | ---: | ---: |
| Lido-Days.mp3 | 48.00 s | −17.1 LUFS | −5.0 dBTP |
| Sunbreak.mp3 | 76.80 s | −12.1 LUFS | −0.8 dBTP |
| motor.mp3 | 4.45 s | −15.9 LUFS | −7.9 dBTP |

To repeat the measurement from the repository root, run the following command for each file.

```sh
ffmpeg -hide_banner -i public/Sunbreak.mp3 -af ebur128=peak=true -f null -
```

## Fixes in client/audio.js

1. **Engine loop.** The engine recording ended far from its first sample, risking a tick every few seconds. A 59.5 ms raised-cosine crossfade blends the tail into the head once at decode time. The loop resumes immediately after that head. With decoded audio and the actual loop helper, the largest channel step across the join fell from 0.1248 to 0.0038 at 48 kHz and from 0.1302 to 0.0041 at 44.1 kHz, on a scale where 1 is full amplitude.
2. **Stacked effects.** Boost, tire noise and simultaneous impacts could sum with music above full scale. The effects bus now has unity gain through 0.4 amplitude, then rounds off to a maximum sample value of 0.599. Race music peaks around 0.210 at the current 0.23 volume. This leaves room for music without turning down ordinary engine sounds.
3. **Start signal.** Pads and jumps reused the starting beep. Separate cues now identify a pad sweep, a jump whoosh and a drift release. A successful outgoing hit gets a sharp confirmation while incoming damage retains its bass impact.

## Remaining listening checks

Race music is 5 LU louder than menu music at equal gain. The race mix now uses a gain of 0.23 against 0.33 in the garage, for a smaller 1.9 LU lift on browsers that support media volume. Check pickup clarity on phone speakers during a crowded start.

Verification covered decoded samples, curve bounds and mocked Web Audio cue selection, reset and mute. Device playback, browser loop scheduling and the combined output's true peak remain unverified.
