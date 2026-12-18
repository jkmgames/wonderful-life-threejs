# Three.js Browser Game — Copilot Instructions

## Architecture & Hosting
- Build as a zero-build static web app (`index.html`, `style.css`, `src/*.js`) ready for GitHub Pages.
- Import Three.js via ES module CDN: `https://esm.sh/three@0.170.0` (and addons from `https://esm.sh...`).
- Do not use Node.js build tools, bundlers, or external `.glb`/`.mp3` assets; generate all geometry, canvas textures, and Web Audio API sound effects procedurally.
- Keep game state (time, season, weather, gold, inventory, crop grids, animal affection, villager friendship, audio settings) decoupled from Three.js mesh rendering inside `src/state.js`.

## Three.js Standards & Common Mistakes to Avoid
- Always use `requestAnimationFrame` with clamped delta time (`Math.min(delta, 0.05)`) so physics and movement never jump when switching browser tabs.
- Dispose of temporary geometries, materials, and textures when removing or replacing objects in the scene to prevent WebGL memory leaks.
- Enable `renderer.shadowMap.enabled = true` with `THREE.PCFSoftShadowMap`, and configure directional shadow camera bounds tightly around the playable farmstead (`[-28, 28]`) so shadows are crisp.
- Handle `window.addEventListener('resize', ...)` to update both `camera.aspect` and `renderer.setSize`.

## HUD Audio Controls & Mute/Volume Snippet
- Include compact, non-intrusive Music and SFX controls in the top-right HUD corner so players can independently mute or adjust volume at any time.
- Wire HUD audio controls cleanly to `AudioManager` (`src/audio.js`) and persist preferences in `localStorage`:
  ```html
  <div id="audio-controls" class="hud-panel">
    <button id="toggle-music" type="button" aria-label="Toggle Music">🎵 On</button>
    <input id="music-volume" type="range" min="0" max="1" step="0.05" value="0.2" title="Music Volume" />
    <button id="toggle-sfx" type="button" aria-label="Toggle Sound Effects">🔊 On</button>
    <input id="sfx-volume" type="range" min="0" max="1" step="0.05" value="0.6" title="SFX Volume" />
  </div>
  ```
- Ensure clicking any HUD audio button or slider initializes/resumes `AudioContext` cleanly if suspended, without stealing keyboard focus (`e.target.blur()`) from WASD/Spacebar controls.
