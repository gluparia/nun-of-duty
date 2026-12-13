# Deploying the game

Use a static HTTPS host that can serve HTML, JavaScript modules, CSS and fonts. The build uses relative asset URLs, so you can serve it at the root of a domain or in a subdirectory.

## Build and test

Use Node.js 24 and npm 11. From the game repository, run the following commands.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run check
```

The check runs lint, type checks, unit tests, a production build and browser tests. On Linux, install the browser system dependencies as well. For a build alone, run `npm run build`. To inspect it locally, run `npm run preview`.

## Publish

Upload only the contents of `dist/`. Keep `index.html` and the `assets/` directory together. If your host supports cache controls, let browsers revalidate the HTML so it always points to the current versioned assets. Everything in the output is public. Keep credentials and hosting configuration outside the build.

## Verify

Open the deployed address in a signed-out browser. Check that the scene renders, the controls respond, and pause and resume work. Test portrait and landscape on a phone. Motion access needs a secure context and may require a tap. Verify that drag controls work when access is denied.

To roll back, restore the previous known-good build as a complete set of files.
