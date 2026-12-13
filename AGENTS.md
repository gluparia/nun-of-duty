# Working on Nun of duty

- Use [gluparia/nun-of-duty](https://github.com/gluparia/nun-of-duty) as the authoritative repository. Start from the current GitHub branch and inspect local changes. Release from `main`. Never develop against an independent Sites fork.
- Before committing in a new checkout, check both Git identities as described in [Commit privacy](README.md#commit-privacy). Use the matching GitHub noreply address for your own commits. Keep pre-cleanup history, including the old Sites branch, out of GitHub.
- Keep initialization, scene state, rendering, timing, input, configuration and lifecycle separate. Prefer small functions. Release Three.js resources and remove listeners on teardown.
- Target current Safari, Chrome, Edge and Firefox where available. Give iOS and Android equal priority. Test portrait and landscape on phones, tablets and desktops. Keep input device independent.
- Use elapsed seconds for animation. Preserve visibility suspension, context recovery and resolution limits.
- Add dependencies only when needed. Favor maintained libraries for complex functionality. Commit package-lock.json with dependency changes.
- Run relevant checks before committing and npm run check before every production deployment. Inspect screenshots for visual changes. Report unsupported tests explicitly. Emulation does not establish physical device support.
- Run checks locally or on authorized self-hosted infrastructure. Never configure or use GitHub-hosted runners without explicit approval. Do not add paid CI or testing services.
- Update README.md alongside changes and record significant architectural decisions and tradeoffs.
- Keep hosting APIs out of game logic. Preserve a portable static build and relative URLs. Publish only trees verified against GitHub main and never commit credentials.

## Production target

Deploy Nun of duty to the existing public ChatGPT Site `appgprj_6b1e4e6795c08191bc78387ccd5f5dcb` at https://nunofduty.giorgioluparia.com. Use the project ID in `.openai/hosting.json` and verify it against this ID before publishing. The production Site slug is `nun-of-duty`. Never create a second Site for a release or choose a target by display name alone.

Follow the [release procedure](README.md#publishing). Preserve the public audience and custom domain. Use the public Sites deployment flow. GitHub repository visibility is independent of the game's audience.
