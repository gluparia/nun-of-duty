# Nun of duty

[Play Nun of duty](https://nunofduty.giorgioluparia.com) · [GitHub source](https://github.com/gluparia/nun-of-duty)

Aim at the nuns emerging from cover in a moonlit churchyard. The 60-second clock starts when you aim or fire. Each nun you take down earns 100 points. The six-shot magazine reloads automatically when empty.

Each appearance randomly selects one of the ten characters in the [roster](src/roster.js). Each has an independent 5% chance of becoming a zombie. Ordinary nuns take one hit. Look for glowing red eyes and a counter above a zombie showing the hits left out of the original 2–10. Tougher zombies stay out longer, and reloading preserves your progress against them.

## Controls

- On iPhone or iPad, tap anywhere in the game and choose Allow if Safari asks for motion access. Safari requires a gesture for the permission request and can reject an automatic request without showing a prompt. Other browsers start tilt aiming on load when supported.
- Hold the phone comfortably as you grant access. Turn left or right like a camera and tip up or down. The scene moves under the centered crosshair and stays in place when you stop. Pause and resume to use a new hand position for the current view.
- Drag on the scene to aim with a mouse or touchscreen. Tap or click anywhere on the playfield or press Space to fire at the centered crosshair. Releasing a drag won't fire.
- Tap the circular arrow or press R to reload early. Tap pause or press Escape to pause.

## Local development

Use Node 24 LTS and npm 11. From this checkout, run `npm ci` then `npm run dev`. The browser needs WebGL 2. Motion sensors generally require HTTPS or localhost. Drag aiming works without sensor access. If Safari blocks motion after a tap, check the website’s permissions in Safari and reload the page.

`npm run build` creates a portable static build in `dist/` with relative URLs. Run `npm run preview` to serve that directory. Fonts and assets are local. There are no server-side game services or analytics.

## Design

The TypeScript renderer, animation loop and lifecycle modules manage pixel density, elapsed time, visibility, WebGL recovery and teardown. The JavaScript game modules build the scene and map motion and pointer events to the camera. The round simulation is independent of the renderer. The HUD and pause menu use HTML so that touch controls size independently of the drawing buffer.

Motion aiming uses the direction of the rear camera derived from device orientation. Heading and elevation are relative to the initial pose. Tracking the camera direction lets portrait and landscape share the same controls. When starting nearly flat, the screen's top edge supplies a stable direction instead. If the browser supplies only gravity, lean sideways to aim horizontally. Gravity alone cannot measure turning left or right. Once a valid orientation arrives, gravity readings no longer affect aim.

A wide-angle camera frames the chapel, mountains and churchyard. The yard stores moonlight and firelight separately in the vertex data, so a single shader can vary light across the stones and grass as the lanterns flicker. This trades some vertex memory for fewer draw calls. Bat wings, mist, swaying grass and character movement use elapsed time.

The [cast artwork](src/cast) includes the Baker, Elder, Grin, Charmer, Mother Superior, Soloist, Before Coffee, Librarian, Boxer and Gardener. Both versions of the Charmer use the revised velvet dress in `charmer.webp`. Each character uses a skinned 3D mesh. Cross-sections derived from the costume silhouette form the head, torso and robe, with a separate trailing veil and shoes. Eight bones animate the spine, neck, shoulders, hips, skirt and veil. The portraits supply the surface detail on the front, including hands and props. The sides transition to dark fabric. This keeps the cast small enough for mobile and favors a front-facing view. Meshes are built on first use and cached. A hit must land on an opaque part of the active character and clear the cover geometry in the yard. The renderer adjusts resolution to frame rate, preserving detail at normal screen densities within the overall pixel budget.

## Verification

Install the Playwright browsers with `npx playwright install chromium firefox webkit`. On Linux, install the corresponding system libraries. Run `npm run check` for lint, TypeScript checks, simulation and resolution tests, production build and browser tests. Run locally or on authorized self-hosted infrastructure.

Unit tests cover the zombie probability boundary, all nine zombie hit counts, reloads, scoring, respawns, turns across zero degrees, stationary readings, calibration and sensor fallback. Playwright simulates motion permission and a turn with the crosshair centered. It also checks both orientations, firing, pausing, restarting, WebGL recovery where supported, and the error message for unavailable WebGL. It skips the gameplay scenario when a browser cannot initialize WebGL 2. Check motion permission, tilt and touch on physical iOS and Android devices before treating emulation as device coverage.

## Commit privacy

In [GitHub email settings](https://github.com/settings/emails), enable **Keep my email addresses private** and **Block command line pushes that expose my email**. Copy your account’s GitHub noreply address. In each new clone, set it with `git config --local user.email "YOUR_NOREPLY_ADDRESS"` and check both `git var GIT_AUTHOR_IDENT` and `git var GIT_COMMITTER_IDENT` before committing. Recheck the outgoing commits with `git log --format="%h %ae %ce" FETCH_HEAD..HEAD` after fetching GitHub main with `git fetch origin main`.

## Deployment

The game runs on any static HTTPS host. See [Deploying the game](DEPLOYMENT.md) for build, upload and verification steps. No account credentials or environment variables are required to build it.
