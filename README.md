# Nun of duty

[Play Nun of duty](https://nunofduty.giorgioluparia.com) · [GitHub source](https://github.com/gluparia/nun-of-duty)

Aim at the figures emerging from cover in a moonlit churchyard. The 60-second clock starts when you aim or fire. Each hit earns 100 points. The six-shot magazine reloads automatically when empty.

## Controls

- On iPhone or iPad, tap anywhere in the game and choose Allow if Safari asks for motion access. Safari requires a gesture for the permission request and can reject an automatic request without showing a prompt. Other browsers start tilt aiming on load when supported.
- Hold the phone comfortably as you grant access. Turn left or right like a camera and tip up or down. The scene moves under the centered crosshair and stays in place when you stop. Pause and resume to use a new hand position for the current view.
- Drag on the scene to aim with a mouse or touchscreen. Tap the red button or press Space to fire.
- Tap the circular arrow or press R to reload early. Tap pause or press Escape to pause.

## Local development

Use Node 24 LTS and npm 11. From this checkout, run `npm ci` then `npm run dev`. The browser needs WebGL 2. Motion sensors generally require HTTPS or localhost. Drag aiming works without sensor access. If Safari blocks motion after a tap, check the website’s permissions in Safari and reload the page.

`npm run build` creates a portable static build in `dist/` with relative URLs. Run `npm run preview` to serve that directory. Fonts and assets are local. There are no server-side game services or analytics.

## Design

The TypeScript renderer, animation loop and lifecycle modules manage pixel density, elapsed time, visibility, WebGL recovery and teardown. The JavaScript game modules build the scene and map motion and pointer events to the camera. The round simulation is independent of the renderer. The HUD and pause menu use HTML so that touch controls size independently of the drawing buffer.

Motion aiming uses the direction of the rear camera derived from device orientation. Heading and elevation are relative to the initial pose. Tracking the camera direction lets portrait and landscape share the same controls. When starting nearly flat, the screen's top edge supplies a stable direction instead. If the browser supplies only gravity, lean sideways to aim horizontally. Gravity alone cannot measure turning left or right. Once a valid orientation arrives, gravity readings no longer affect aim.

The church, cemetery and figures use procedural geometry. A seeded layout and baked vertex lighting reduce asset downloads and draw calls at the cost of some startup work. A smaller subset of scene triangles handles cover during hit tests. The renderer adjusts resolution to frame rate and caps the total pixel count.

## Verification

Install the Playwright browsers with `npx playwright install chromium firefox webkit`. On Linux, install the corresponding system libraries. Run `npm run check` for lint, TypeScript checks, simulation and resolution tests, production build and browser tests. Run locally or on authorized self-hosted infrastructure.

Unit tests cover turns across zero degrees, stationary readings, calibration and sensor fallback. Playwright simulates motion permission and a turn with the crosshair centered. It also checks both orientations, firing, pausing, restarting, WebGL recovery where supported, and the error message for unavailable WebGL. It skips the gameplay scenario when a browser cannot initialize WebGL 2. Check motion permission, tilt and touch on physical iOS and Android devices before treating emulation as device coverage.

## Commit privacy

In [GitHub email settings](https://github.com/settings/emails), enable **Keep my email addresses private** and **Block command line pushes that expose my email**. Copy your account’s GitHub noreply address. In each new clone, set it with `git config --local user.email "YOUR_NOREPLY_ADDRESS"` and check both `git var GIT_AUTHOR_IDENT` and `git var GIT_COMMITTER_IDENT` before committing. Recheck the outgoing commits with `git log --format="%h %ae %ce" FETCH_HEAD..HEAD` after fetching GitHub main with `git fetch origin main`.

If you have a clone from before the email cleanup, use a fresh clone. Transfer outstanding changes as patches without personal metadata. Merging the old history would restore the addresses.

## Publishing

| Production setting | Value |
| --- | --- |
| Source | [gluparia/nun-of-duty](https://github.com/gluparia/nun-of-duty), branch `main` |
| Existing ChatGPT Site | Nun of duty, project `appgprj_6b1e4e6795c08191bc78387ccd5f5dcb` |
| Audience | Public, playable without signing in |
| Game | https://nunofduty.giorgioluparia.com |
| Default Sites URL | https://nun-of-duty.amiablemite2.chatgpt.site |
| Hosting manifest | `.openai/hosting.json`, static directory `dist` |

1. Verify that `git remote get-url origin` points to `gluparia/nun-of-duty`. Start from its current `main` branch and inspect the working tree. Follow [AGENTS.md](AGENTS.md). Install locked dependencies with `npm ci`, install the test browsers, and run `npm run check`. Inspect the screenshots for visual changes and report any unavailable tests.
2. Commit and push to GitHub. Verify that `git rev-parse HEAD` equals the SHA returned by `git ls-remote origin refs/heads/main`. Build from that clean revision with `npm run build` if the check did not already build it.
3. Use Sites `get_site` with the manifest project ID. Check that the ID matches the table, the audience is public and the custom hostname is attached. Resolve any mismatch before publishing. Reuse this Site for every release.
4. Request a short-lived Sites source credential for the same project. Keep GitHub as `origin`. If the Sites branch can fast-forward, push the verified commit to its main branch. Otherwise follow [the separate Sites history procedure](#keeping-old-email-metadata-out-of-github) below. Check the remote SHA. Never force-push, store tokens in Git, or put credentials in the archive.
5. Package the manifest and built files together with `tar -cf /tmp/nun-of-duty.tar .openai/hosting.json dist`. Call `save_site_version` with the project ID, matching full commit SHA and archive. Pass the saved version ID to `deploy_site_version` for the existing public audience. Track a pending deployment with `get_deployment_status`.
6. Confirm success, the saved source SHA, public access and an active custom domain. Open the custom HTTPS address without signing in. Verify that the game loads and the controls respond. For rollback, revert the change on GitHub and repeat the checks and release steps.

### Keeping old email metadata out of GitHub

The private Sites source branch can still contain the pre-cleanup commits. If step 4 cannot fast-forward for this reason, never merge that branch back into GitHub. Check for independent changes first. In a detached worktree, create a Sites-only merge commit with the verified GitHub tree, the current Sites tip and the verified GitHub tip as parents. Verify that the tree IDs match, then push the merge only to Sites with a normal fast-forward push. Build and package that clean Sites checkout and use its full commit SHA in step 5. Keep the GitHub SHA in the merge message for traceability.

### DNS

Cloudflare hosts the `giorgioluparia.com` zone. The `nunofduty` CNAME points to `custom-domains.chatgpt.site` with proxying off. Preserve the verification TXT records. Routine releases reuse the mapping. If validation fails, compare the live records with the values returned by Sites for this hostname and refresh the custom domain status.
