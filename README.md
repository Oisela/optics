# Optics, animated

Interactive animations for a course on classical and quantum optics. Each page shows one idea or
experiment, with sliders, presets and a short explanation.

The site is plain HTML, CSS and JavaScript. There is no build step.

## Layout

- `index.html`: the overview, grouped by chapter.
- `<name>/index.html` and `<name>/main.js`: one animation per folder.
- `assets/catalog.js`: the list of chapters and animations. The overview and the page header are built from it.
- `assets/kit.js`: page frame, canvas loop, controls, copy link and embed.
- `assets/sphere.js`: a small 3D view for the Poincaré sphere.
- `assets/katex/`: KaTeX for the formulas (MIT licence, see `assets/katex/LICENSE`).
- `thumbs/`: preview pictures of the overview.
- `tools/`: helpers for screenshots and checks, not needed to run the site. `node tools/check.mjs <name> …` opens the pages, clicks every preset and reports errors.
- `CHANGELOG.md`: what changed in each version. The version number is set in `assets/catalog.js` and shown in the footer.

## Run it locally

Any static file server works, for example:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Links and embedding

Every animation has a stable address, `…/<name>/`. Slider settings can be part of the link,
for example `…/poincare-sphere/?theta=0&e1=qwp&a1=45`. Add `embed=1` to show only the animation,
for use in an iframe. `theme=light` or `theme=dark` fixes the colours.

## Add an animation

1. Add an entry to `assets/catalog.js`.
2. Create a folder with `index.html` (copy one of the existing pages) and `main.js`.
3. In `main.js`, call `init({ slug })`, describe the controls with `app.controls([...])` and draw with `app.draw((g, t, dt) => { ... })`.
4. Run `node tools/thumbs.mjs <name>` to make the preview pictures.
