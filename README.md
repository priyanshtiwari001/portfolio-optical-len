# Priyanshu Tiwari · Portfolio

## Run and share

Run `python3 -m http.server 4783 --bind 127.0.0.1` inside this folder. Open [Immersive](http://127.0.0.1:4783/) or [Recruiter](http://127.0.0.1:4783/#recruiter). A fresh visit to the root starts in Immersive. The recruiter link skips the optical renderer until the visitor switches modes. Printing uses the recruiter layout.

Publish this directory as a static site with `index.html` at its root. Set the `og:image` field in `index.html` to the final absolute URL of `preview.jpg` when the public domain is confirmed. Connect the domain and HTTPS through your host. No hosting credentials or external APIs are needed to run the demos.

Run `node build.cjs` to rebuild `../Portfolio.html` (or `node build.cjs --out path/to/file.html` to write elsewhere). The standalone file embeds the JavaScript modules, CSS, fonts and résumé inside a single classic script so it works over `file://`. Serve the folder over HTTP for native ES modules, linked social previews and same-origin tab syncing.

Run `node --test tests/portfolio.test.cjs` to execute the dependency-free unit tests.

## Structure

- `index.html` — document shell, metadata, semantic sections and dialogs (loads `src/app.js` as an ES module).
- `style.css` — stylesheet organized with CSS `@layer` cascade layers, custom properties and consolidated breakpoints.
- `src/data.js` — single source of truth for links, contact info, work history, projects, skills and personal projects.
- `src/dom.js` — URL validation, HTML escaping and safe DOM helper functions.
- `src/demos.js` — Atlas City, Signal Lab and Orbit Studio interactive demos plus pure testable helpers.
- `src/optics.js` — WebGL GLSL shader renderer, procedural project atlas and Canvas 2D fallback.
- `src/story.js` — chapter copy, vector illustrations and lens coordinates.
- `src/scroll.js` — scroll-follow tuning and readable project transitions.
- `src/app.js` — main application controller, scroll choreography, gestures, dialogs, theme transitions and Behind the Glass playground.
- `build.cjs` — zero-dependency standalone single-file bundler.
- `tests/portfolio.test.cjs` — Node built-in test suite.

## Content

Edit the `links` object in `src/data.js` to fill the blank GitHub profile, repositories and hosted demos. Empty or non-HTTP(S) values show unavailable labels. The work history, metrics, availability, education and personal projects come from the supplied résumé. The résumé PDF remains unchanged. Verify the npm package attribution in the PDF before publication.

Atlas City displays a generated GeoJSON district. Signal Lab samples browser frame intervals and includes an explicitly labeled test spike. Orbit Studio lets visitors edit two sample files, inspect imports, apply rule checks and sync edits across open same-origin tabs. Its example AI note is static. No source is executed or sent to an AI service. The project miniatures are procedural illustrations.

## Controls

- Drag the hero lens, swipe vertically to navigate or rotate a project horizontally. Hold for a close-up and tap to launch the demo.
- Select a skill or employer for details. Quick view includes personal projects, commands, sound and the Behind the Glass playground.
- Use Ctrl+K or Command+K. Search and press Enter or use the arrow keys. Developer mode exposes a grid and rendering information.
- Behind the Glass shows the actual rendering code. Its sliders affect the preview. WebGL enables the full shader. The Canvas fallback uses simpler shading.
- Tilt and sound are opt-in. Tilt requires a compatible browser on localhost or HTTPS. Sensor data remains local. Reduced motion starts paused and uses discrete scroll positions.

Anton and Geist are served locally. Their licenses are included.

## Exploring the portfolio

Immersive mode uses native swipe snapping and groups wheel momentum into one step. The twenty stops cover the introduction, three demos, the technology orbit, architecture, HCLTech, WellWiz, personal work and contact. Use the chapter counter to jump between scenes. The kiosk and dashboard are illustrative reconstructions. Recruiter mode and dialogs scroll freely.

Hover or hold a project lens for a live preview. Open the demo to inspect each architecture step. Quick view includes comparison and search. The contact form opens an editable draft in your email app. It does not send messages.
