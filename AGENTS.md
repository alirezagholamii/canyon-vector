# AGENTS.md — 3D River Raid Clone (TypeScript + Three.js)

## 1. Project Overview
Build a modern, 3D reimagining of the classic Atari 2600 game **River Raid** using **TypeScript**, **Three.js**, and **Vite**. The player pilots a fighter jet flying vertically along a procedural, winding canyon/river, destroying enemy ships, helicopters, and jets, refueling over fuel depots, and blowing up bridges to advance checkpoints.

---

## 2. Tech Stack & Tooling
- **Language:** TypeScript (strict mode enabled: `"strict": true`, `"noUncheckedIndexedAccess": true`)
- **3D Engine:** Three.js (`three` + `@types/three`)
- **Build Tool:** Vite (Vanilla TS template, zero framework overhead)
- **Package Manager:** `pnpm`
- **Code Quality:** ESLint + Prettier

---

## 3. Architecture & Directory Structure
Follow a strict separation between **game simulation/state**, **Three.js rendering/scene management**, and **UI/HUD**. Avoid dumping logic into `main.ts` or monolithic classes.

```text
src/
├── main.ts                  # Entry point, bootstrap, resize & visibility lifecycle
├── core/
│   ├── GameEngine.ts        # Fixed-timestep simulation loop & state machine (MENU, PLAYING, PAUSED, GAME_OVER)
│   ├── InputManager.ts      # Keyboard/touch input abstraction with clean polling API
│   ├── AudioSynthesizer.ts  # Procedural Web Audio API retro SFX (laser, explosion, fuel beep, low-fuel alarm)
│   └── Constants.ts         # Tunable gameplay constants, speeds, dimensions, colors
├── entities/
│   ├── PlayerJet.ts         # Player state, banking physics, velocity, fuel consumption
│   ├── Enemy.ts             # Base enemy & variants (PatrolBoat, Helicopter, FighterJet)
│   ├── FuelDepot.ts         # Refuel station entity
│   ├── Bridge.ts            # Checkpoint barrier & destructible bridge segments
│   └── Projectile.ts        # Player bullets & pooled particle debris
├── world/
│   ├── RiverGenerator.ts    # Deterministic/seeded procedural canyon & river width chunk generator
│   └── ChunkManager.ts      # Object pooling & recycling for river terrain chunks and entities
├── rendering/
│   ├── SceneManager.ts      # Three.js Scene, Perspective/Orthographic camera rig, lighting, fog
│   ├── MeshFactory.ts       # Low-poly procedural 3D meshes (jet, boat, helicopter rotors, bridge, fuel tanks)
│   └── ParticleSystem.ts    # InstancedMesh-based explosions, water wakes, and jet exhaust
└── ui/
    └── HudManager.ts        # Lightweight DOM overlay for score, lives, fuel gauge, and game state screens
```

---

## 4. Core Gameplay Mechanics & Rules
1. **Perspective & Camera:**
   - Top-down angled perspective (`PerspectiveCamera` tilted ~60–70° looking forward along `-Z`), giving clear spatial depth of canyon walls while preserving classic vertical-scroller readability.
2. **Flight & Controls:**
   - **Left / Right (`ArrowLeft`/`ArrowRight` or `A`/`D`):** Lateral movement with smooth roll/banking animation (`rotation.z`).
   - **Up / Down (`ArrowUp`/`ArrowDown` or `W`/`S`):** Throttle forward scroll speed (accelerate / decelerate).
   - **Fire (`Space`):** Shoot forward projectiles (single active bolt or rapid-fire cooldown).
   - **Collision with Canyon Walls:** Instant crash/explosion (loses 1 life).
3. **Fuel System:**
   - Fuel drains continuously based on elapsed time and throttle speed.
   - Flying directly over a **Fuel Depot** smoothly replenishes fuel and triggers an ascending pitch audio cue.
   - Reaching `0` fuel triggers a crash.
   - Visual fuel gauge on HUD must clearly indicate low-fuel warning state (`< 25%`) with flashing indicator and audio alert.
4. **Bridges & Checkpoints:**
   - Every N river chunks, spawn a canyon choke point spanned by a **Bridge** with road traffic/visual markers.
   - Destroying the bridge awards bonus points, clears the path, and registers a **Checkpoint** (respawn point on death).
5. **Enemies:**
   - **Ships / Boats:** Patrol horizontally between riverbanks.
   - **Helicopters:** Hover and move laterally with animated rotating blades.
   - **Enemy Jets:** Fly horizontally across the canyon at high speed.

---

## 5. Engineering & Three.js Best Practices
- **Fixed Timestep Loop:** Decouple physics/gameplay updates (`dt` clamped to max `0.05s`) from `requestAnimationFrame` rendering.
- **Zero Per-Frame Allocations:**
  - Pre-allocate `THREE.Vector3`, `THREE.Box3`, and `THREE.Matrix4` scratch objects outside `update()` loops.
  - Use **Object Pooling** for projectiles, enemies, river chunks, and particles—never `new THREE.Mesh()` or `geometry.dispose()` mid-gameplay.
- **Instanced Rendering:** Use `THREE.InstancedMesh` for explosion particles, trees/rocks along riverbanks, and water ripples to keep draw calls minimal (`< 30` draw calls).
- **Procedural Low-Poly Aesthetics:** Build crisp, retro-inspired faceted 3D models via `MeshFactory` using `MeshStandardMaterial` with `flatShading: true`, directional sunlight + hemisphere fill light, and subtle distance fog to hide chunk spawn/despawn horizons seamlessly.
- **Deterministic Hitboxes:** Use tight, forgiving AABB (`THREE.Box3`) or capsule/sphere bounds decoupled from visual mesh rotation (e.g., banking the jet shouldn't unfairly widen its hitbox).
- **Resource Cleanup:** Implement explicit `dispose()` methods on scene managers and geometries/materials when tearing down.
- **Web Audio API SFX:** Synthesize all retro sound effects (white-noise explosions, square/sawtooth laser sweeps, fuel pickup chimes, engine hum) natively in `AudioSynthesizer.ts` with zero external audio file dependencies.

---

## 6. Implementation Milestones (Execution Order)
1. **Scaffold & Scene Setup:** Initialize Vite + TS, configure strict `tsconfig.json`, set up `SceneManager` with lighting, water plane, and camera rig.
2. **Procedural River & Chunk Streaming:** Implement `RiverGenerator` and `ChunkManager` with infinite scrolling riverbank geometry and narrow bridge choke points.
3. **Player Jet & Controls:** Add `PlayerJet`, banking animations, throttle speed control, wall collision detection, and `AudioSynthesizer` engine sound.
4. **Combat & Entities:** Implement `Projectile` pooling, `Bridge` destruction + checkpoints, `FuelDepot` refueling mechanics, and enemy AI (`PatrolBoat`, `Helicopter`, `FighterJet`).
5. **Juice & Polish:** Add `ParticleSystem` explosions, water wakes, camera shake on explosions, HUD fuel gauge, start/pause/game-over screens, and `localStorage` high score persistence.

---

## 7. Constraints & Verification
- Do **not** rely on external `.glb`/`.gltf` models or `.mp3`/`.wav` assets—everything must be self-contained, procedural, and immediately runnable via `pnpm dev`.
- Ensure `pnpm build` passes with zero TypeScript errors (`tsc --noEmit`) before completing the task.