# Nun of duty

[Play Nun of duty](https://nunofduty.giorgioluparia.com) · [GitHub source](https://github.com/gluparia/nun-of-duty)

Survive the moonlit churchyard with three hearts and no time limit. Play starts when you aim or fire. Ordinary nuns retreat if you miss them. Red-eyed zombies charge toward you. Every zombie that reaches you takes one heart, and the run ends when you lose the last one.

Each ordinary nun or zombie randomly uses one of the ten characters in the [roster](src/roster.js). Any look can become a zombie. Ordinary nuns take one hit. Zombies show their remaining and maximum hit points above their heads. The game reloads automatically when the six-shot magazine is empty. A normal reload takes 0.95 seconds.

With normal ammunition, the first miss after each reload is safe. The second miss and each later miss have an independent 20% chance of causing a jam. Hits never cause a jam. A jam has its own sound and lasts 0.95 seconds. The normal reload then starts, for a total delay of 1.90 seconds. All reloads reset the miss count and preserve damage.

The interface uses the first English or Italian entry in the browser’s language preferences when the page loads. It defaults to English. The title and the 30 spoken Latin lines stay the same in both languages.

The HTML includes an English description and a [link preview](public/nun-of-duty.jpg) with the Charmer emblem over the cemetery. If the public domain changes, update the absolute Open Graph URLs in `index.html`.

## Christmas 2026

The temporary `Christmas` branch adds Santa hats to the full cast. Heavy snow falls outside. The near and distant flakes share one draw call. A light layer collects on outdoor surfaces. Throw snowballs with the usual controls. At rest, the hand grips the top of the snowball. The hand turns up and moves out of view. The snowball enters from the top of the screen. Tap the snowflake or press R to pack more snowballs. If a jam occurs, the snowball drops. A hit causes a burst of snow. A Golden Nun gives six golden snowballs.

The standard build checks the device clock in `Europe/Zurich` at the first aim or throw. Only games that start on 25 or 26 December 2026 use the theme. At 00:00 on 27 December, new games use the standard theme again. An active game keeps its theme across midnight, pauses and scene changes. Restart starts a new game. The initial screen previews the current date.

Run `npm run dev` to test the theme on any date. Use `npm run build -- --mode christmas-dev` for a private test build. Use `npm run build` to test the date limits. The standard build has no URL or storage switch for the event.

The [seasonal modules](src/christmas/) generate the meshes, textures, particles and sound effects. Hats do not change the hit areas. The game registers the hit on input. The snowball arrives 130 milliseconds later. Only the visible reaction and impact effects wait for the ball. The spawn and reload clocks continue as usual. The game records the same actions for score validation and uses the same leaderboard. To remove the event, build from the unmodified game branch.

## The route

The first clock starts when you aim or fire. After 30 seconds, new nuns stop appearing. You can still aim, fire, reload and score until the last nun falls, retreats or reaches you. A zombie that reaches you still takes a heart. If you have hearts left, the walk starts as soon as the path is clear. You cannot fire, aim or lose a heart during the walk.

| Stop | Location | Time of day |
| --- | --- | --- |
| 1 | Cemetery | Midnight |
| 2 | Church front | Dawn |
| 3 | Inside the church | Morning |
| 4 | Garden | Afternoon |
| 5 | Town | Dusk |

Each walk takes 4.4 seconds. The next 30 seconds start on arrival. The route repeats after the town. Score, hearts, ammo and difficulty carry over. Reloads can finish during a walk. Pausing, switching apps or turning the device to portrait stops both clocks. Restart returns to the cemetery at zero points and resets difficulty.

## Zombie difficulty

Zombies start at 10% of appearances. The first zombie appears at a random position among the first ten nuns. In the opening cemetery, later zombies arrive 6–14 appearances apart. Each walk adds five percentage points. The rate reaches 35% on the first return to the cemetery and 50% after the eighth walk. The game shortens the remaining wait when the rate increases. Random rounding preserves each target average.

Zombies start at 2–10 hit points. Each of the first eight walks adds one hit point to the range and widens the zigzag. On the first return to the cemetery they have 7–15 hit points. The maximum range is 10–18. Each scene shortens the run time for the same base roll. The first reduction is 4%. Later reductions gradually decrease as the time approaches 72% of the original. The base roll includes a reload allowance for targets above six hits. The visible model, its shadow and the hit test use the same position.

## Golden Nun

On the first return to the cemetery, the Golden Nun becomes available. Each appearance from then on has a 5% chance of being golden. If a zombie was due, it waits for the next ordinary appearance. The Golden Nun moves from side to side. She retreats without taking a heart. Her health uses the zombie range for the current stage. After she leaves cover, you have one second per starting hit point plus 0.95 seconds for each reload needed from a full magazine. For example, she stays out for 7.95 seconds with 7 hit points and 19.90 seconds with 18. Damage does not shorten this time. She then retreats.

With normal ammunition, a body hit makes a metallic sound and uses ammunition. It causes no damage and does not count as a miss. Each headshot removes exactly one hit point. A kill earns 8× the rounded time-based score. For example, a base score of 50 earns 400 points. She disappears in a flash of gold without blood or a fallen body.

### Golden ammunition

A Golden Nun kill immediately replaces the ammunition with six golden rounds. The revolver and ammunition indicators glow gold. Each hit kills an enemy, including another Golden Nun, regardless of health or hit location. The usual score multipliers and hostage penalty apply. Another Golden Nun kill restores the count to six. Each shot uses one round, including a miss. The revolver cannot jam or reload manually while golden rounds remain. The sixth shot starts a normal reload unless it earns a new set of golden rounds.

The game and score validator use the same ammunition count and a flag for the type of ammunition. These values persist through a pause, a walk or a signed continuation. A new game starts with normal rounds. Sessions signed before rules version 10 retain the original ammunition rules.

## Priest and hostage

Each appearance has a 4% chance of a crossing, starting in the cemetery. Each direction gets 2%. The pair start at 1.85 metres per second. A full crossing in the first scene takes 7.14 seconds. The opening encounter starts closer to the centre and takes 4.78 seconds.

After each scene change, the priest and boy walk faster. Their crossing time decreases at the same rate as a zombie’s charge time. Their speed approaches 2.57 metres per second across repeated loops. A new game resets their speed. The scene waits for an active crossing to finish. If they leave unchallenged, the player keeps the same score and hearts.

The priest crouches behind the boy and holds the back of his striped shirt. The nearest visible surface determines who is hit. A blue slash across the reticle warns that the boy is in front. A direct hit on him ends the encounter and subtracts four times the rounded base score. A miss follows the usual rules.

The priest starts with 2–10 hit points. Each of the first eight walks adds one point, just as it does for a zombie. A body hit removes one point. A headshot removes two (60%), three (30%) or four (10%). His remaining health appears above his head. Either finishing hit saves the boy and earns four times the rounded base score. At two seconds the score changes by +200 or −200. The total can go below zero. Each encounter scores once.

The priest bleeds red when hit. Only a fatal headshot on the priest triggers the head burst. When he dies, he releases the shirt and falls as the boy runs away. The priest says [Deus puer violatus](src/cast/Priest-B.wav).

If the boy takes a direct hit, he says [Deo canis](src/cast/Boy-B.wav). The new recording uses the synthetic voice settings from take B. Small red drops start at the point of impact and follow the same surface as his knees bend and he falls onto his side. The priest releases the shirt and runs away. Both outcomes use independent copies of the [walking models](src/crossing.js) for the [fall and escape](src/rescue.js), so the next encounter can start on schedule.

Replay version 7 distinguishes a hit on the boy from a hit on the priest’s body. Version 9 applies the change in speed to both the animation and the crossing deadline. Earlier signed sessions retain their original timing, hit and scoring rules.

## High scores

After a game, enter a public name of up to 18 characters and tap **Save**. You can play again without submitting. Open **High scores** from the pause menu to check the board. The board shows five scores per page. Each row includes the local date of submission beside the score. It opens at your rank when you qualify. The browser remembers the last submitted name in session storage for the current tab, including page reloads. If storage is unavailable, the name lasts until the page closes or reloads.

The public board keeps up to 50 scores across all control modes. Each name can have one Tilt score, one Drag score and one Mouse score. For each name and control mode, the board shows the highest unexpired score. If you save a lower score, the game confirms your save and shows your best score and rank. When the best expires, the next highest eligible score takes its place with its own original date. Capitalization and extra spaces do not change the name. Earlier runs win ties. Each score expires 30 days after submission. Saving again never extends this period. The server can discard runs that can no longer qualify. It schedules the next expiry and checks the cutoff on each request. The server calculates the rank and sets the submission date.

### Compare controls

Open **High scores** from pause or finish a game. The board opens on your current control mode. Select **All** to see the mode beside each entry. Select **Tilt**, **Drag** or **Mouse** to compare players in that mode. Page numbers and positions apply to the selected list.

- **Tilt** applies after the game receives a valid motion reading. Scores from before this update also count as Tilt.
- **Drag** covers touch and mouse dragging, including fallback when tilt access or pointer capture fails.
- **Mouse** applies to free mouse aiming. Releasing the pointer to use a menu keeps that choice.

The filters share one top 50. All shows each qualifying control mode separately for the same name. The game records the control mode separately from the filter. Changing the filter before saving cannot change the recorded mode. The server returns the overall and mode ranks. The browser filters the ordered list without extra requests.

### Score verification

The score service issues a signed game ID, start time and random seed at the start of each game. If the service is unavailable, you can play without saving a score. Start a new game after reconnecting.

The browser records shots, reloads and changes in the game state in memory. It sends these events only when you save. The service uses the same game rules and random seed to reproduce jam decisions, reload times, appearances, damage, ammunition, movement between locations and the loss of all three hearts. Signed sessions from before the change keep their original reload, appearance and scoring rules. It checks the elapsed time against its clock and calculates the points again. It rejects an incorrect total or an incomplete game. Pauses and time spent on menus earn no extra points.

Each request carries up to 512 events. For longer games, the service signs the intermediate state and returns it to the browser. Only the final request needs leaderboard storage. A retry cannot extend a score’s lifetime or restore a replaced entry. The server keeps a used game ID until its ticket expires, 30 days after issue. It does not store the event log.

The board has no player accounts. Verification checks that the reported hits are possible under the game rules. The server checks that the submitted mode is valid and prevents a retry from changing it. It cannot verify physical input, reproduce aiming against the rendered scene or establish ownership of a name.

## Scoring

The base value of a kill is up to 100 points. The value drops quickly at first, then more slowly. A kill after one second earns 67 points, after two seconds 50, and after four seconds 33. The game rounds `100 / (1 + seconds / 2)` to the nearest integer. Each appearance starts its own count, including the move out of cover. The first character waits for your first input. Pausing freezes the action and the score calculation.

A hit sprays red blood from an ordinary nun or green blood from a zombie. A fatal headshot produces a wider burst and leaves a textured neck wound with exposed bone. A zombie that survives a headshot keeps its head.

The knees bend, then the body falls to one side or onto its back. After the body settles, small drops of blood spray from the wound for one second. The next nun can appear while the body is still on the ground. A fallen nun cannot take a hit or earn more points.

The crosshair turns red over the body and gold over the head. For ordinary nuns and zombies, each body hit deals one damage. Each headshot independently rolls 2 damage (60%), 3 damage (30%) or 4 damage (10%). For these two types, a finishing headshot doubles the rounded kill score, whatever the damage roll. Earlier headshots show their damage and earn no points.

## Controls

Play in landscape. The crosshair stays in the center. With mouse, drag or tilt, you can turn about 63° to each side. A portrait view stops the game and shows the rotation prompt. Return to landscape to continue. If the browser released your mouse, select **Click to resume**.

The speaker button in the pause menu turns sound on or off. The setting stays in effect when you resume.

### PC

Select **Play with mouse** to capture the pointer. During mouse aiming, **ESC to pause** replaces the buttons in the upper right. Press **Esc** to release the mouse and open the pause menu. Move the mouse without holding a button. The camera moves under the fixed crosshair. Mouse capture uses the [Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API). A mouse movement changes the view on the next frame. The scoring rules are the same for all input methods.

| Action | Control |
| --- | --- |
| Aim | Move the mouse |
| Fire | Left-click or press Space |
| Reload | R |
| Enter or leave full screen | F, where supported |
| Turn sound on or off | M |
| Pause and release the mouse | Esc |

Adjust **Mouse sensitivity** before play or on the pause screen. The range is 25% to 200%. The default is 100%. The browser stores your setting on this device when local storage is available.

In mouse mode, select **Click to resume** to return to play. The game stays paused until the browser captures the mouse. Pressing **Esc** again leaves the pause menu open. On the scores panel, **Esc** returns to the pause menu.

Some browsers release the mouse when you leave full screen. The game pauses when capture ends. If the browser blocks capture at startup, drag to aim and click to fire. You can also select **Drag only** at startup. Releasing a drag does not fire.

### Phones and tablets

- The controls guide opens once per page load in landscape. Choose **Enable tilt** to aim by moving your phone. Allow access to the accelerometer if the browser asks. The game requests permission directly from that button.
- Choose **Drag only** to play without motion access. This can make aiming harder. If you deny permission, you can still drag. Reload the page to choose again.
- Hold the phone comfortably as you grant access. Turn left or right like a camera and tip up or down. The scene moves under the centered crosshair and stays in place when you stop. Pause and resume to use a new hand position for the current view.
- With tilt enabled, keep a finger on the playfield and move the phone to aim. Drag at the same time for fine adjustments. The correction stays in effect when you lift your finger. These games count as **Tilt** on the scoreboard.
- Tap anywhere on the playfield to fire at the centered crosshair. While you drag with one finger, tap with a second finger to fire. You can repeat the taps and keep aiming with the first finger. Lifting the aiming finger does not fire a second shot. This works with **Drag only** and **Enable tilt**.
- The [playfield controls](src/playfield.js) track each finger separately. They cancel native touch gestures to prevent page zoom. The menu, score filters and name field keep their normal touch behavior.
- Tap the cylinder beside the ammo counter or press R to reload early. The six indicators fill in sequence, and a final click signals that the 0.95-second reload is complete. Tap pause or press Escape to pause.

The browser tab, Home Screen, rotation prompt, score badge and pause menu use the same gold Charmer emblem. In Safari, tap **Share** (under **•••** on some layouts), then **Add to Home Screen**. Turn on **Open as Web App** if available and tap **Add**. Open the game from the new icon to play without Safari’s toolbars. If iOS keeps a previous icon, remove the old shortcut and add it again.

On phones and tablets, the game checks the display mode once when the page loads. The prompt comes before the rotation reminder in portrait and before the controls guide in landscape. It stays closed during play, rotation and restarts. Full-screen and standalone launches skip this step.

- On iPhone and iPad, follow the Home Screen instructions above or tap **Continue in browser**.
- On Android, tap **Full screen** to hide the browser bars or **Dismiss** to continue. If the request fails, you can try again or dismiss the prompt. Browsers without the Fullscreen API skip this step. During play, use the four corners beside the sound button to enter or exit full screen. The installed game requests full screen at launch through the web app manifest.

When the browser hides the game, the current run pauses. Select **Resume** on return to restore sound. The mute setting persists when switching apps. Reduce Motion disables cylinder rotation, head bob and side-to-side sway during walks.

## Local development

Use `dev` for new work. The private test site uses that branch. The public game uses `main` after approval. Both branches are public. A push alone does not publish the game. See the [branch workflow](DEPLOYMENT.md#branch-workflow).

Use Node 24 LTS and npm 11. From this checkout, run `npm ci` then `npm run dev`. The browser needs WebGL 2. Motion sensors generally require HTTPS or localhost. Drag aiming works without sensor access. If Safari blocks motion after a tap, check the website’s permissions in Safari and reload the page.

`npm run build` creates a portable static build in `dist/` with relative URLs. Run `npm run preview` to serve that directory. Fonts and assets are local. The development and preview servers use a separate in-memory SQLite board. Production serves the same interface through a shared service. The board does not block play if the service is unavailable.

## Design

The TypeScript renderer, animation loop and lifecycle modules manage pixel density, elapsed time, visibility, WebGL recovery and teardown. The JavaScript game modules build the scene and map motion and pointer events to the camera. The round simulation is independent of the renderer. The HUD and pause menu use HTML so that touch controls size independently of the drawing buffer.

The [Rosary model](src/rosary) uses a separate 3D camera in the lower right. The renderer clears depth after the world pass, so the scenery cannot cut through the hand. Only the world camera and the character meshes participate in aiming. The prop has four opaque meshes and shares a material across the engraved metal, glove and beads. The colour of the reflections changes at each location.

The hand jolts during a jam. The enamel glows red and a wisp of smoke rises. During a reload the wrist turns, the pendant swings and the gold ornament rotates with the six indicators. Both sequences use the game clock. Reduce Motion suppresses the swing, recoil, smoke and flash. The camera lowers the model during a walk.

Two reusable skeletons animate fallen bodies separately from the live target. They share the costume geometry and textures to limit memory use. Each fall lasts 0.9 seconds, followed by one second at rest and a 0.23-second fade. Two slots cover the overlap with the existing 1.12-second spawn delay. The animation follows the simulation clock and clears on restart or arrival at a new location.

Motion aiming uses the direction of the rear camera derived from device orientation. Heading and elevation are relative to the initial pose. Returning to landscape recalibrates the tracker at the current view. When starting nearly flat, the screen's top edge supplies a stable direction instead. If the browser supplies only gravity, lean sideways to aim horizontally. Gravity alone cannot measure turning left or right. Once a valid orientation arrives, gravity readings no longer affect aim.

The canvas and crosshair share the same fixed viewport, so mobile browser toolbars cannot offset the aim point. Shots use the last rendered crosshair result. The hit test interpolates the costume opacity over each triangle and checks deeper surfaces through transparent cutouts.

The landscape camera narrows the vertical field of view on wide phones to limit distortion. Trees, vaults, lamps, graves and grass extend around both sides of the churchyard. The yard stores moonlight and firelight separately in the vertex data, so a single shader can vary light across the stones and grass as the lanterns flicker. This trades some vertex memory for fewer draw calls. Bat wings, mist, swaying grass and character movement use elapsed time.

The round tracks the route index and elapsed time of each 4.4-second walk. The camera follows a curve at eye height, looks ahead through turns and rises on the church steps. The cemetery and church front share a single exterior. The sky and lighting change as the camera passes through the cemetery gate at dawn.

The remaining locations connect through hinged doors. As a door swings open, the renderer uses a stencil to draw the destination through the opening from the same viewpoint. Only the approach to an open door requires two views. The game prepares the next location near the end of the stage and switches to its cover geometry on arrival. The exterior stays in memory for quick restarts. Other locations release their meshes and textures on departure.

The game synthesizes nine short audio clips once at startup and reuses them with slight pitch variation. Shots have a sharp attack and delayed reflections. Impacts and headshots have distinct sounds. A soft limiter handles overlapping effects. The reload animation and metallic clicks follow the round clock so they pause together, and skipped frames never trigger a burst of queued clicks.

Each hit on an ordinary nun or zombie triggers one of 30 spoken Latin curses, including hits that a zombie survives. The list includes “Christus canis!”, “Deus canis!”, “Christus asinus!”, “Christus spurcus!” and “Maria scrofa!”. The game picks a different line from the last one, fades out any previous voice and respects mute, pause and app switching.

[The cue sheet](src/voices.js) indexes [one local audio file](src/cast/curses.mp3) decoded in parallel with game startup. The voices are AI-generated with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign). The recordings use Italian pronunciation with stress marks for Ecclesiastical Latin. Silence trimming and volume adjustments keep the voices clear without additional pitch effects or room noise. The game needs no speech service or installed device voices.

WebKit can keep an audio context marked as running even after a phone stops routing its output. The game releases that context on page hide and creates a new one on the next user gesture. A foreground focus event also tries to resume a suspended or interrupted context. Controls and simulation keep working when audio is unavailable.

Zombies emerge from cover and accelerate down the open path. Their progress drives the forward lean, stride, bouncing steps and flowing veil. On contact, the zombie disappears during a short recovery period to prevent repeated damage. A killing hit stops the approach immediately. The game checks the impact's texture coordinates on the moving mesh against the head region for that character, excluding the separate trailing veil.

The [Golden Nun](src/golden.js) has her own skinned mesh and [costume](src/cast/golden.webp). The material softens highlights for a matte gold finish. The face is more opaque than the gown, and the veil lets more scenery through. A depth pass adds one draw call to prevent overlapping layers from accumulating opacity. Hits use the nearest animated surface and exclude the halo.

The [cast artwork](src/cast) includes the Baker, Elder, Grin, Charmer, Mother Superior, Soloist, Before Coffee, Librarian, Boxer and Gardener. Both versions of the Charmer use the revised velvet dress in `charmer.webp`. Each character uses a skinned 3D mesh. Cross-sections derived from the costume silhouette form the head, torso and robe, with a separate trailing veil and shoes. Eight bones animate the spine, neck, shoulders, hips, skirt and veil. The portraits supply the surface detail on the front, including hands and props. The sides transition to dark fabric. This keeps the cast small enough for mobile and favors a front-facing view. Meshes are built on first use and cached. A hit on an ordinary nun or zombie must land on an opaque part of the active character and clear the cover geometry in the yard. The renderer adjusts resolution to frame rate, preserving detail at normal screen densities within the overall pixel budget.

## Verification

Install the Playwright browsers with `npx playwright install chromium firefox webkit`. On Linux, install the corresponding system libraries. Run `npm run check` for lint, TypeScript checks, simulation and resolution tests, production build and browser tests. Run locally or on authorized self-hosted infrastructure.

Unit tests cover the first zombie and all nine opening gap lengths and every later target rate, all nine zombie hit counts, reloads, score decay, headshot damage, respawns, survival, turns across zero degrees, stationary readings, calibration and sensor fallback. Playwright simulates motion permission and a turn with the crosshair centered. It also checks portrait suspension, landscape resumption, firing, a headshot on a moving zombie, losing all three hearts, pausing, restarting, WebGL recovery where supported, and the error message for unavailable WebGL. It skips gameplay scenarios when a browser cannot initialize WebGL 2. Check motion permission, tilt and touch on physical iOS and Android devices before treating emulation as device coverage.

Desktop checks cover mouse capture, loss of capture, manual aiming, adjustable sensitivity, keyboard shortcuts, full screen and return from pause. Some headless browsers block pointer capture. Use a headed browser to check capture on those engines.

Score tests cover signed sessions, replay at different frame rates, long games, altered totals, timing, retries, promotion of unexpired scores by name and control mode, ranking, capacity, retention and the HTTP interface. Browser tests submit scores only to the local test server. Route tests check two complete circuits, the last encounter after the 30-second cutoff, pauses during a walk, reloads and the zombie schedule. Audio tests simulate switching apps, a rejected resume attempt and restoring a muted page.

## Commit privacy

In [GitHub email settings](https://github.com/settings/emails), enable **Keep my email addresses private** and **Block command line pushes that expose my email**. Copy your account’s GitHub noreply address. In each new clone, set it with `git config --local user.email "YOUR_NOREPLY_ADDRESS"` and check both `git var GIT_AUTHOR_IDENT` and `git var GIT_COMMITTER_IDENT` before committing. Recheck the outgoing commits with `git log --format="%h %ae %ce" FETCH_HEAD..HEAD` after fetching GitHub main with `git fetch origin main`.

## Deployment

The game runs on any static HTTPS host. See [Deploying the game](DEPLOYMENT.md) for build, upload and verification steps. No account credentials or environment variables are required to build it.
