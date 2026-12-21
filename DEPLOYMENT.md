# Deploying the game

Use a static HTTPS host that can serve HTML, JavaScript modules, CSS and fonts. The build uses relative asset URLs, so you can serve it at the root of a domain or in a subdirectory.

## Branch workflow

1. Start new work on `dev`. Push the changes to `origin/dev`. Both branches are public.
2. Use the private release procedure to publish the selected `dev` commit to the owner-only test site. Keep temporary test settings and test scores in the private environment.
3. After testing and approval, remove temporary settings. Check the final game on Dev. If the game changes, test the new commit before promotion.
4. Fast-forward `main` to the approved commit and push `main`. If the branches diverge, integrate the changes on `dev` and test again. Do not force-push.
5. Publish production from the verified `origin/main` commit. Verify the release and confirm both branches point to the approved commit.

Deployment is a separate step. Keep hosting configuration and the two site repositories outside the public Git history.

## Build and test

Use Node.js 24 and npm 11. From the game repository, run the following commands.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run check
```

The check runs lint, type checks, unit tests, a production build and browser tests. On Linux, install the browser system dependencies as well. For a build alone, run `npm run build`. To inspect it locally, run `npm run preview`.

## Score service

Use a separate persistent service for a shared leaderboard. The local development and preview servers provide their own temporary database. The default production endpoint is `./api/scores`. To use a separate HTTPS origin, set `SCORE_ENDPOINT` to its public endpoint before the build. Vite writes this URL to `score-service.json`. Keep credentials out of this file.

The portable [service module](server/scores.js) handles GET, POST and OPTIONS. Initialize its schema in SQLite. Call `migrateScores(sql)` after initialization on existing boards. It adds the control column once and assigns earlier scores to Tilt while preserving the expiry times. Run each leaderboard operation in a single transaction, supplying the server time in milliseconds. Schedule the returned next expiry and run `prune` at that time. Use its return value to schedule the following deletion. Allow only the intended game origins for cross-origin requests.

Serve the session route at `GET /api/scores/session` and the board at `/api/scores`. Supply `sessions(secret)` from [validation.js](server/validation.js) as the fourth argument of `scoresRequest`. Use a private random key of at least 32 bytes. Keep it stable between deployments. Key changes invalidate games in progress. Use the same release of `src/replay.js`, `src/round.js` and `src/roster.js` on both sides. Return `result.board` from the transaction on success and `{conflict: true}` on a conflicting retry. Do not accept unsigned totals from old clients. Signed version 1 sessions can finish without a control mode and count as Tilt. Version 2 sessions require `tilt`, `drag` or `mouse` on the final save.

## Publish

Upload only the contents of `dist/`. Keep `index.html` and the `assets/` directory together. If your host supports cache controls, let browsers revalidate the HTML so it always points to the current versioned assets. Everything in the output is public. Keep credentials and hosting configuration outside the build.

## Verify

Open the deployed address in a signed-out browser. Check that the scene renders, the controls respond, and pause and resume work. Test portrait and landscape on a phone. Motion access needs a secure context and may require a tap. Verify that drag controls work when access is denied.

To roll back, restore the previous known-good build as a complete set of files.
