---
name: web-audio-pastoral-sfx
description: Procedural Web Audio API synthesis for pastoral 3D games, including footsteps, watering splashes, cow moos, chicken clucks, UI/farming chimes, and cozy acoustic background chord loops without external audio files. Load when implementing or updating sound effects, audio managers, or background music.
---

# Web Audio API Pastoral Sound Effects & Music Skill

## 1. AudioContext Lifecycle & Browser Autoplay Rules
- Encapsulate all audio logic inside `src/audio.js` exporting an `AudioManager` class or singleton.
- Lazy-initialize `new (window.AudioContext || window.webkitAudioContext)()` on the first user gesture (`keydown`, `pointerdown`, or `click`) to comply with browser autoplay policies.
- If `ctx.state === 'suspended'`, call `await ctx.resume()` before scheduling nodes.
- Route all sound effects through a `sfxGain` node and background music through a `musicGain` node, both connected to a master `GainNode` (`0.6` default) so the HUD can offer independent Mute / Volume controls.
- Always disconnect or stop oscillators and buffer sources (`node.onended = () => node.disconnect()`) after playback finishes to prevent memory leaks.

## 2. Reusable Noise Buffer Helper
- Pre-generate a 2-second white/pink noise `AudioBuffer` once during initialization so footsteps, hoe thuds, and water splashes share the buffer without allocating new arrays every frame:
  ```js
  const bufferSize = ctx.sampleRate * 2;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  ```

## 3. Procedural Sound Effect Recipes
- **Footsteps (Grass, Dirt & Wood Bridge):** Trigger every `0.35s` while moving. Play a short (`0.06s`–`0.09s`) slice of the noise buffer through a `BiquadFilterNode`: `bandpass` at `800–1100 Hz` (`Q: 1.5`) with `±12%` pitch jitter for grass/soil; `bandpass` at `320–450 Hz` (`Q: 3.0`) paired with a `110 Hz -> 65 Hz` triangle thump for the wooden bridge.
- **Watering Can Splash & Stream Refill:** For watering, route `0.35s` of noise through a `bandpass` filter (`1400 Hz`, `Q: 2.0`) modulated by a `12 Hz` LFO. For stream refill, layer a `0.5s` noise splash with 3 rapid upward sine chirps (`350 -> 700 Hz`, `450 -> 900 Hz`, `550 -> 1100 Hz`).
- **Hoe Till & Sickle Harvest:** For hoeing, combine a `0.12s` low-pass noise burst (`400 Hz`) with a `130 Hz -> 48 Hz` sine drop. For harvesting/selling, play a bright `C5 -> E5 -> G5` triangle-wave arpeggio (`0.08s` per note).
- **Dairy Cow Moo:** Layer two detuned `sawtooth` oscillators (`110 Hz` and `112.5 Hz`) through a resonant `lowpass` filter (`Q: 4.5`) sweeping `260 Hz -> 540 Hz -> 310 Hz` over `1.1s` with a smooth attack and release.
- **Chicken Cluck:** Trigger 2–3 rapid staccato bursts (`0.07s` each, spaced `0.09s` apart) using a `triangle`/`sawtooth` wave sweeping `320 -> 580 -> 260 Hz` through a `1100 Hz` `bandpass` filter (`Q: 3.0`).

## 4. Cozy Acoustic Chord Loop (Background Music)
- Schedule a gentle chord progression (`Fmaj7 -> Em7 -> Dm7 -> Cmaj7`, `2.4s` per chord) using lookahead scheduling (`setInterval` checking `ctx.currentTime + 0.2s`).
- Synthesize plucked acoustic warmth by combining a `triangle` oscillator (fundamental) with a low-volume `sine` oscillator (`+1 octave`, `0.2` gain) through a `lowpass` filter (`950 Hz`) with `0.03s` attack, `1.8s` exponential decay, and a `0.04s` per-note strum stagger.
