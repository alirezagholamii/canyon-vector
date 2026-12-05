# Canyon Vector

Canyon Vector is a 3D browser arcade game inspired by classic river shooters. Pilot a jet through a procedurally generated canyon, shoot enemy boats and aircraft, and destroy bridges to unlock checkpoints. The game uses TypeScript, Three.js, and Vite, with procedural 3D models and synthesized Web Audio sound effects.

## Run locally

Use Node.js 24 or later, pnpm 11.5.3, and a browser with WebGL 2 support.

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite.

## How to play

Stay between the canyon walls and fly directly over fuel depots to refill your tank. The HUD warns you when fuel falls below 25%. Each bridge takes three hits to destroy and awards 500 points. You start with three aircraft and respawn at the latest checkpoint after a crash if you have aircraft remaining. Your best score is saved in your browser.

| Action          | Keyboard               |
| --------------- | ---------------------- |
| Start or retry  | `Enter`                |
| Steer           | `←` / `→` or `A` / `D` |
| Adjust throttle | `↑` / `↓` or `W` / `S` |
| Fire            | `Space`                |
| Pause or resume | `Esc` or `P`           |
| Toggle sound    | `M`                    |

Use the on-screen controls to steer, adjust throttle, and fire on touch devices.

## Development

| Command             | Purpose                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `pnpm build`        | Type-check and build the production bundle in `dist/`                                          |
| `pnpm preview`      | Serve the production build locally                                                             |
| `pnpm test`         | Run the Vitest suite                                                                           |
| `pnpm test:e2e`     | Run the Playwright suite. Install Chromium first with `pnpm exec playwright install chromium`. |
| `pnpm lint`         | Run ESLint                                                                                     |
| `pnpm format:check` | Check formatting with Prettier                                                                 |

See the [architecture guide](docs/architecture.md) for the simulation loop, river streaming, rendering, and where to change gameplay settings.

## License

[MIT](LICENSE)
