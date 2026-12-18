---
name: threejs-pastoral-world
description: Procedural Three.js techniques for pastoral 3D environments, rolling terrain, low-poly farm animals, multi-stage crops, and dynamic day/night/seasonal lighting. Load when creating or updating 3D world geometry, animals, foliage, or lighting systems.
---

# Three.js Pastoral World & Procedural Assets Skill

## 1. Rolling Terrain & Stream Construction
- Build the valley ground using a high-segment `PlaneGeometry` (e.g., `120x120` with `64x64` segments) rotated `-Math.PI / 2`.
- Keep the central farmstead plot (`x: [-18, 18], z: [-18, 18]`) flat (`y = 0`) so soil plots, buildings, and fences sit flush without floating or clipping.
- Displace vertices outside the flat farmstead zone using layered sine/cosine waves for rolling hills, and carve a gentle depression (`y = -0.35`) along a curved path for the stream.
- Render water using a semi-transparent `MeshStandardMaterial` (`roughness: 0.15`, `metalness: 0.6`, `transparent: true`, `opacity: 0.82`) slightly above the riverbed (`y = -0.15`), and span it with a planked wooden bridge at `y = 0.05`.
- Use vertex colors (`geometry.setAttribute('color', ...)`) with `vertexColors: true` to blend grass, dirt paths, and sandy riverbanks smoothly without external texture files.

## 2. Procedural Low-Poly Farm Animals
- Assemble animals using hierarchical `THREE.Group` rigs so head, legs, and tails pivot cleanly around local origins:
  - **Dairy Cow:** Rounded capsule/box torso with procedural spots drawn onto a `256x256` `CanvasTexture`, distinct head group with snout, ears, and horns, four articulated leg pivots, pink udder cylinder underneath, and a swinging tail.
  - **Chicken:** Egg-shaped body sphere scaled along Z, small head sphere with red comb (`BoxGeometry`), orange cone beak, wattle, and two thin yellow leg cylinders.
- Animate idle behavior in the update loop using sine-wave bobbing for breathing/pecking, gentle head turns, and leg swing synced to horizontal movement speed.
- Keep animals constrained inside fenced pasture bounds using simple AABB clamping and smooth steering away from fence perimeters.

## 3. Multi-Stage Crops & Soil States
- Represent each farm plot as a data object `{ state: 'untilled' | 'tilled' | 'watered', crop: null | 'turnip' | 'tomato' | 'corn' | 'strawberry', stage: 0 | 1 | 2, daysGrown: 0 }`.
- Swap or tint soil mesh material dynamically: grass green (`untilled`), warm brown (`tilled`), and deep dark espresso (`watered`).
- Render crop growth stages procedurally:
  - **Stage 0 (Seed/Sprout):** Small cluster of tiny green cones/planes peeking above the soil.
  - **Stage 1 (Growing):** Leafy stem group (`CylinderGeometry` + angled leaf planes) scaled to 60% full height.
  - **Stage 2 (Harvestable):** Full-size foliage plus distinct fruit/vegetable meshes (white/purple bulb for Turnip; red spheres for Tomato; yellow ears for Corn; red berries for Strawberry).

## 4. Dynamic Day/Night & Seasonal Lighting
- Drive lighting from normalized in-game time (`0.0` to `24.0`):
  - **Morning (6:00–9:00):** Warm peach directional light (`#ffcca8`), soft lavender/blue hemisphere sky (`#9ec5ff`), light exponential fog (`THREE.FogExp2`).
  - **Noon (10:00–16:00):** Bright crisp sunlight (`#fff8e7`, intensity `1.8`), clear sky blue background (`#87ceeb`).
  - **Sunset (17:00–19:30):** Deep golden-orange directional light (`#ff7b39`) at a low angle with elongated shadows.
  - **Night (20:00–5:30):** Cool moonlight (`#4a6fa5`, intensity `0.35`), dark navy sky (`#0d1629`), and warm glowing emissive windows (`emissive: #ffaa33`) on the farmhouse.
- Shift ground grass vertex colors and tree foliage materials across the 4 seasons: lush emerald (`Spring`), deep vibrant green (`Summer`), warm amber/ochre (`Autumn`), and snow-dusted white/pale blue (`Winter`).
