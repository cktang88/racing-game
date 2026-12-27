# Race audio review

## Source measurements

FFmpeg decoded the stereo MP3s at 48 kHz. These are file levels before playback gain.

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

[The score player](../client/score.js) starts after the first gesture using the same unlocked Web Audio context as the effects. A screen change crossfades menu and race over 240 ms. Restarting a race fades out and restarts the recording from its intended pickup. Hiding the tab, muting or setting Music to zero stops playback and preserves the playhead. If decoding is unavailable the native media player takes over, with one active track at a time. That fallback can still have a seek gap at a repeat.

### Loop timing

The encoded files include 1,105 samples of leading delay at 48 kHz and between 47 and 815 samples of trailing padding. Chromium automatically removes those samples. [The loop helper](../client/score-loop.js) also handles decoders that return the padded length. The audio itself has a short quiet lead. To span it, the helper takes the attack of a matching beat in the same recording and splices it into the decoded buffer across the repeat. It blends the 45 ms before the boundary, carries the attack for 28 ms and blends back out by 59 ms. Both channels keep the same timing. The full loop has exactly the decoded musical length, within one frame at the tested sample rates.

| Recording | Full loop | Attack in recording | First bars on a slow download | Cue bytes |
| --- | ---: | ---: | ---: | ---: |
| Lido Days | 48.00 s | 16.00 s | 4.00 s | 105,068 |
| Sunbreak | 76.80 s | 3.20 s | 6.40 s | 180,812 |
| Cinder | 89.60 s | 6.40 s | 6.40 s | 173,612 |
| Nightshift | 89.30 s | 22.32558 s | 5.581395 s from the pickup | 387,980 |

The first download can start playing before the whole file arrives. The player takes complete MP3 frames from that response and updates the Xing counts in a private copy. The first bars repeat if the remaining data stalls. Once the full master is ready, the cue stops at the same audio clock instant and position that the master begins. The player skips the cue when the circuit has already warmed up or a decoder declines it.

After all four selections, the compressed cache holds 7.44 MiB. The player retains decoded stereo PCM for the menu and selected race, up to 50.4 MiB at 48 kHz plus transient cue, transition and decoder allocations. It serializes full decodes and skips superseded lobby selections. Replaying the same circuit reuses its audio. Returning to an evicted circuit decodes again from the compressed cache. Outputs above 48 kHz use a 48 kHz offline decoder when available.

### Playback verification

A Chromium 156 AudioWorklet captured both output channels at 48 kHz through one full repeat of each track. The old native stream had produced 59 ms of digital silence on Lido Days and up to 174 ms in the circuit tests. Each new repeat had zero silent frames in the 200 ms around the seam, with silence defined as both channels below 0.000001 amplitude. A separate test delayed the rest of each response by 10.3 seconds. All four cue repeats and all four switches to the complete master had zero silent frames. The measured stereo handoffs matched the decoded originals within 0.000001 amplitude after compensating for nominal gain.

Run `node --test test/score.test.js` after changing a recording. Recheck its beat positions, encoder delay, Xing header, frame boundaries and pickup timing. For packet positions use `ffprobe -v error -of json -show_entries packet=pts_time,size,pos public/Sunbreak.mp3`.

The browser behavior is documented by MDN for [decoding](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData), [creating a buffer source](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createBufferSource), [scheduling starts and offsets](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start), [repetition](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loop), [loop start](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loopStart) and [loop end](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loopEnd).

## Remaining listening checks

To match integrated levels, the nominal gains are 0.23 for Sunbreak, 0.267 for Cinder and 0.273 for Nightshift against 0.33 for Lido Days in the garage. The user volume multiplies these gains. Check pickup clarity on phone speakers during a crowded start.

Verification covered decoded samples, curve bounds and mocked Web Audio cue selection, reset and mute. Physical iOS playback and the combined output on phone speakers still need a listening check.

## Stereo effects

The Paddock bank contains 12 short cuts from four original Sound sessions. Ignition supplies the solenoid, combustion, wastegate and pressure sounds. Prism supplies glass, electricity and projectile effects. Slipstream supplies the launch and passing air. Victory supplies the finish-line crowd. The stereo master was trimmed to the transient, high-pass filtered per effect, faded at the boundaries and encoded as one 424 KiB variable-rate MP3.

After the first interaction, the browser decodes the bank once. Each event has an arrangement of one to three layers, plus a quiet synthetic attack. The synth stays at its original gain during download or if decoding fails. A jump, hop, drift release, pad, takeoff or turbo item suppresses the simultaneous ordinary boost burst. Boost taps inside 650 ms share the first ignition. The mixer reserves the alert for a separate synthesized channel and caps concurrent sampled voices at 14.

The first offline Chromium pass rendered 25 separate cues and a 69-second Caldera drive at 48 kHz. Mixing the latter over Cinder at 0.267 measured −18.6 LUFS and −5.8 dBTP. A six-second synthetic pileup stress test over the same music peaked at −2.2 dBTP. These checks preceded the final retrigger and pitch changes and the new continuous motors. They are specific to the test input and mix.
