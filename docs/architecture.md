# Canyon Vector architecture

Canyon Vector is a browser arcade game built with TypeScript, Three.js, and Vite. The simulation owns rules and game state. Three.js draws the world, the DOM displays telemetry and menus, and Web Audio synthesizes sound effects. [`src/main.ts`](../src/main.ts) creates these systems and connects them through the engine's `GameView` interface.

```mermaid
flowchart LR
    Keyboard["Keyboard and touch"] --> Input["InputManager"]
    Input --> Engine["GameEngine"]
    HUD["HudManager"] -->|Menu and toolbar actions| Bootstrap["main.ts"]
    Bootstrap -->|Start, pause, resume| Engine
    Engine -->|Updates| World["Player, entities, and chunks"]
    Engine -->|Frame state and effects| View["GameView in main.ts"]
    View --> Scene["SceneManager"]
    View -->|Score, fuel, lives, and screens| HUD
    View -->|Engine speed and sound effects| Audio["AudioSynthesizer"]
```

## Frame loop and game state

[`GameEngine`](../src/core/GameEngine.ts) runs one `requestAnimationFrame` loop. It caps elapsed frame time at 50 ms and accumulates it in `PLAYING`. The simulation advances in steps of 1/120 second. The engine passes the resulting state and frame delta to `GameView.draw()` once per animation frame, including on menu and pause screens.

Each simulation step polls steering and throttle, advances the player, streams river chunks, updates enemy movement, resolves projectiles and refueling, and checks for crashes. [`InputManager`](../src/core/InputManager.ts) provides held actions for steering, throttle, and fire, plus one-shot keyboard actions for starting, pausing, and muting. A short Fire press from the keyboard or touch controls is kept until the next shot is available. Focused menu and toolbar buttons retain native keyboard activation. The HUD buttons call the corresponding commands through `main.ts`.

A new run goes from `MENU` to `PLAYING`. Pausing moves the engine to `PAUSED`, clears held input, and stops simulation updates. A crash deducts one life and starts a short recovery period within `PLAYING`. When recovery ends, the engine respawns the player if any lives remain or enters `GAME_OVER`. Starting again resets the run. The best score is stored in `localStorage` under `canyon-vector-best`.

## River streaming and collision

- The river is defined by a seeded centerline and half-width at each forward distance. The renderer samples the same functions the engine uses for canyon-wall collisions. Bridge chunks narrow the river around the bridge. [`RiverGenerator.ts`](../src/world/RiverGenerator.ts)
- The chunk manager keeps nine 48-unit chunks around the player, including two behind the current chunk. Each slot owns a reusable enemy, fuel depot, and bridge. As the window advances, the manager reassigns the outgoing slot and populates it from the incoming chunk index and seed. [`ChunkManager.ts`](../src/world/ChunkManager.ts)
- The simulation uses lateral `x` and increasing forward `distance`. Collision checks use numeric overlap bounds that are independent of the meshes and their rotations. Projectiles retain their previous distance so the engine can resolve bank and target impacts in travel order. [`GameEngine.ts`](../src/core/GameEngine.ts) · [`Projectile.ts`](../src/entities/Projectile.ts)
- Each bridge hit removes the nearest remaining deck segment. The third hit collapses the support structure, awards 500 points, and saves a respawn point eight units beyond the bridge. Respawning rebuilds the chunk window, disables bridges behind the checkpoint, recenters the aircraft with a full tank, and clears active projectiles. Defeated enemies stay destroyed until a new run. [`Bridge.ts`](../src/entities/Bridge.ts) · [`GameEngine.ts`](../src/core/GameEngine.ts) · [`ChunkManager.ts`](../src/world/ChunkManager.ts)

## Rendering, HUD, and sound

| Module                                                 | Responsibility                                                                                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`SceneManager`](../src/rendering/SceneManager.ts)     | Owns the WebGL renderer, camera, lights, fog, and scene. Maps forward distances to camera-relative Three.js coordinates using `z = player.distance - object.distance`.     |
| [`Terrain`](../src/rendering/Terrain.ts)               | Writes the river and canyon into reusable geometry buffers. Updates vertex data when the terrain origin or streamed chunk indices change.                                  |
| [`MeshFactory`](../src/rendering/MeshFactory.ts)       | Builds low-poly vehicle, depot, and bridge geometry from primitives and combines model parts into meshes that can be batched.                                              |
| [`ParticleSystem`](../src/rendering/ParticleSystem.ts) | Reuses particle records and an instanced mesh for explosions, wakes, and exhaust. The scene also batches models, projectiles, and river decorations with instanced meshes. |
| [`HudManager`](../src/ui/HudManager.ts)                | Updates score, fuel, aircraft, checkpoint, and menu elements when their values or state change.                                                                            |
| [`AudioSynthesizer`](../src/core/AudioSynthesizer.ts)  | Opens an audio context on user interaction, adjusts the engine hum with speed, and plays synthesized cues from simulation events.                                          |

`GameView.effect()` passes events such as shots, bridge destruction, crashes, refueling, and low fuel to rendering and audio. `GameView.reset()` clears visual effects when the player spawns.

## Browser lifecycle

[`main.ts`](../src/main.ts) watches the stage size with a `ResizeObserver` and pauses the game when the page becomes hidden. On page exit it cancels the frame loop, removes listeners, disconnects the resize observer, disposes GPU resources, and closes the audio context. When the browser keeps the page in its back-forward cache, the client pauses and retains its resources for restoration.

## Where to make changes

| To change                                                                         | Start with                                                                                                     |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Global tuning such as speed, chunk size, bolt capacity, or the low-fuel threshold | [`Constants.ts`](../src/core/Constants.ts)                                                                     |
| Handling and fuel drain                                                           | [`PlayerJet.ts`](../src/entities/PlayerJet.ts)                                                                 |
| Damage, scoring, checkpoints, or refueling rules                                  | [`GameEngine.ts`](../src/core/GameEngine.ts) and the relevant file in [`src/entities/`](../src/entities/)      |
| River shape and entity placement                                                  | [`RiverGenerator.ts`](../src/world/RiverGenerator.ts) and [`ChunkManager.ts`](../src/world/ChunkManager.ts)    |
| Camera, mesh shapes, and visual effects                                           | [`src/rendering/`](../src/rendering/)                                                                          |
| HUD behavior, markup, or styling                                                  | [`HudManager.ts`](../src/ui/HudManager.ts), [`index.html`](../index.html), and [`style.css`](../src/style.css) |
