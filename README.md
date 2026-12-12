# 3D Game

A single lit cube rotates on a dark, full-window WebGL 2 canvas. The only overlay is an FPS reading. There are no gameplay controls, external assets, analytics or backend.

[Private GitHub source](https://github.com/gluparia/3d-game) · [Owner-only Site](https://cube-gluparia.amiablemite2.chatgpt.site)

## Run

Use Node 24 LTS (tested with 24.22.3) and npm 11. Clone with an account that can read the private repository.

```sh
git clone https://github.com/gluparia/3d-game.git
cd 3d-game
npm ci
npm run dev
```

Open the local URL printed by Vite. WebGL 2 and JavaScript are required. If WebGL is unavailable, check hardware acceleration and graphics drivers. For device testing on a trusted LAN, use `npm run dev -- --host` and the reported network URL.

## Validate locally

Install Playwright's matching browser binaries with `npx playwright install chromium firefox webkit`. On a clean Linux runner, use `npx playwright install --with-deps chromium firefox webkit` with system package permissions. Use a WebGL 2 capable graphics stack. On Linux without a display, try `xvfb-run -a npm run check` with Mesa software rendering. No hosted runner, cloud browser subscription or workflow is required.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Oxlint, including tests and configuration. Warnings fail validation. |
| `npm run typecheck` | Strict TypeScript check without emitting files |
| `npm test` | Node tests for rotation at 15–144 Hz and resolution limits |
| `npm run build` | Validate production bundling and emit dist/ |
| `npm run preview` | Inspect the existing build locally |
| `npm run test:browser` | Start Vite preview on free port 4173 and test the latest build. Build first. |
| `npm run check` | Lint, type check, unit tests, production build and all browser tests in order |

Filter with `npm run test:browser -- --project=ios`. Projects are chromium, firefox, webkit, ios (iPhone 13), android (Pixel 7) and tablet (iPad Pro 11). Playwright uses WebKit for Apple profiles and Chromium for Android. One worker limits GPU contention. To target an already accessible deployment set TEST_URL to its full URL, including a trailing slash. Private Sites requires an authenticated session. Never commit credentials or browser state.

The suite inspects rendered pixels for a centered colored object and a changing silhouette, swaps viewport dimensions, checks canvas bounds and console errors, simulates visibility changes and unavailable WebGL, and exercises context loss when the extension is available. Inspect PNGs under test-results/ after each run. Mobile profiles and resized viewports emulate layout. They do not test physical GPUs, native rotation events, power use or browser chrome. Before claiming device coverage, check real iOS and Android phones and tablets, and current Safari, Chrome, Edge and Firefox on their supported operating systems. Rotate each device, background and resume the tab, and check motion, safe areas, readability and sustained FPS.

## Architecture and decisions

- **src/main.ts** wires the scene, renderer, status text and cleanup. **index.html** supplies the full-window layout.
- **src/scene.ts** owns the perspective camera, procedural beveled cube, vertex colors, ambient and directional lights, and geometry/material disposal. Angular velocity is in radians per active second. A physics engine or fixed simulation step would add no value for uniform rotation.
- **src/loop.ts** computes deltas from animation timestamps, resets timing when paused and reports FPS about once per second.
- **src/renderer.ts** manages WebGL, observes CSS size, fits the camera to the shorter axis and adjusts the drawing buffer independently. **src/config.ts** sets speed, 2× density cap, 2.5 MP budget and 60 FPS target. Quality drops below 45 FPS and recovers at 58 FPS or higher. Display refresh and device load determine actual FPS.
- **src/lifecycle.ts** stops hidden or context-lost rendering and restarts after visibility or Three.js context restoration. It handles back/forward cache and disposal.
- **src/input.ts** provides opt-in keyboard, captured pointer (mouse/touch) and gamepad state. Bind with an AbortSignal when controls are needed. No input listeners run for this demo.

Three.js is the sole runtime dependency. Its matching development types pull in declarations and supporting packages for optional examples, including Rapier. The demo imports no physics engine. Vite may warn that the minified Three.js bundle exceeds 500 kB. The scene uses the renderer immediately, so it ships in one cacheable JS file.

## Release

1. Start with a clean GitHub checkout. Run `npm ci` and `npm run check`, inspect screenshots and resolve failures. Commit source, tests, documentation and lockfile together. Push to GitHub. Compare `git rev-parse HEAD` with `git ls-remote origin refs/heads/main` for a main release.
2. In Codex use Sites with the existing project ID in .openai/hosting.json. Confirm owner-only access. GitHub uses SHA-256 for this repository and the Sites deployment repository uses SHA-1. Use current Git with SHA-256 support. Keep origin pointed at GitHub. Use a separate temporary checkout of the Sites deployment branch with fresh write credentials. Mirror all tracked files from the verified GitHub commit (including dotfiles and deletions), compare file lists and bytes, and commit the mirror with a `GitHub-Commit: <full GitHub SHA-256>` trailer. Push to Sites main without rewriting its history. Never develop in this staging copy.
3. Package .openai/hosting.json and dist/ from that revision at the archive root. Use Sites private save and deploy with the full Sites SHA-1 and archive. Confirm successful status, URL, revision and owner-only access. In an authenticated browser verify the cube rotates, FPS updates and resizing works. Record both commit IDs. For rollback, revert the change on GitHub and repeat validation and publication.
4. For any other static host, run `npm ci && npm run build` and serve the **contents** of dist/ over HTTPS, with index.html as the default document and JavaScript MIME types enabled. Relative asset URLs support subdirectories. Enforce private access at the host. No Sites manifest, environment variables, server process or provider SDK is needed at runtime.

For future Codex sessions open the GitHub checkout, read AGENTS.md, check branch and working tree, then follow the commands above. Define gameplay separately.
