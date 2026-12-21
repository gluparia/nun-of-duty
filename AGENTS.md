# Working on Nun of duty

- Use [gluparia/nun-of-duty](https://github.com/gluparia/nun-of-duty) as the authoritative repository. Check for local changes before switching branches. Use `dev` for development and private testing. Use `main` for approved production releases. Both GitHub branches are public. Keep deployment configuration outside this repository.
- Before committing in a new checkout, check both Git identities as described in [Commit privacy](README.md#commit-privacy). Use the matching GitHub noreply address for your own commits. Keep private repository history out of public branches.
- Keep initialization, scene state, rendering, timing, input, configuration and lifecycle separate. Prefer small functions. Release Three.js resources and remove listeners on teardown.
- Target current Safari, Chrome, Edge and Firefox where available. Give iOS and Android equal priority. Test portrait and landscape on phones, tablets and desktops. Keep input device independent.
- Use elapsed seconds for animation. Preserve visibility suspension, context recovery and resolution limits.
- Add dependencies only when needed. Favor maintained libraries for complex functionality. Commit package-lock.json with dependency changes.
- Run relevant checks before committing and npm run check before every production deployment. Inspect screenshots for visual changes. Report unsupported tests explicitly. Emulation does not establish physical device support.
- Run checks locally or on authorized self-hosted infrastructure. Never configure or use GitHub-hosted runners without explicit approval. Do not add paid CI or testing services.
- Update README.md alongside changes and record significant architectural decisions and tradeoffs.
- Keep hosting APIs out of game logic. Preserve a portable static build and relative URLs. Before publishing, verify the source against the corresponding GitHub branch. Never commit credentials.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the branch workflow. Follow the maintainer’s private deployment instructions for both environments. Keep host identifiers, DNS configuration, credentials and release archives out of this tree and the browser bundle.
