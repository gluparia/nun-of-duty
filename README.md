# Nun of duty

[Play the owner-only game](https://cube-gluparia.amiablemite2.chatgpt.site) · [GitHub source](https://github.com/gluparia/3d-game)

Aim at the figures emerging from cover in a moonlit churchyard. The 60-second clock starts when you aim or fire. Each hit earns 100 points. The six-shot magazine reloads automatically when empty.

## Controls

- Tap the phone icon, grant motion permission if prompted, and hold the device in a comfortable starting position. Tilt to move the view. Toggle motion off and on to recalibrate.
- Drag on the scene to aim with a mouse or touchscreen. Tap the red button or press Space to fire.
- Tap the circular arrow or press R to reload early. Tap pause or press Escape to pause.

## Local development

Use Node 24 LTS and npm 11. From this checkout, run `npm ci` then `npm run dev`. The browser needs WebGL 2. Motion sensors generally require HTTPS or localhost. Drag aiming works without sensor access.

`npm run build` creates a portable static build in `dist/` with relative URLs. Run `npm run preview` to serve that directory. Fonts and assets are local. There are no server-side game services or analytics.

## Design

The TypeScript renderer, animation loop and lifecycle modules manage pixel density, elapsed time, visibility, WebGL recovery and teardown. The JavaScript game modules build the scene and map motion and pointer events to the camera. The round simulation is independent of the renderer. The HUD and pause menu use HTML so that touch controls size independently of the drawing buffer.

The church, cemetery and figures use procedural geometry. A seeded layout and baked vertex lighting reduce asset downloads and draw calls at the cost of some startup work. A smaller subset of scene triangles handles cover during hit tests. The renderer adjusts resolution to frame rate and caps the total pixel count.

## Verification

Install the Playwright browsers with `npx playwright install chromium firefox webkit`. On Linux, install the corresponding system libraries. Run `npm run check` for lint, TypeScript checks, simulation and resolution tests, production build and browser tests. Run locally or on authorized self-hosted infrastructure.

Playwright checks both orientations, firing, pausing, restarting, WebGL recovery where supported, and the error message for unavailable WebGL. It skips the gameplay scenario when a browser cannot initialize WebGL 2. Check motion permission, tilt and touch on physical iOS and Android devices before treating emulation as device coverage.

## Publishing

Use GitHub main as the source of truth. Follow AGENTS.md, update the documentation, inspect the screenshots and run the release checks. Push the verified commit to GitHub and confirm its full SHA against the remote. Use this same commit for the existing owner-only Site in `.openai/hosting.json`. Do not force-push or commit authentication credentials.

Package the manifest and the matching `dist/` tree at the archive root. Save and deploy privately with the verified SHA. Confirm the live URL, version and owner-only access. To roll back, revert on GitHub, repeat the checks and deploy the resulting commit.
