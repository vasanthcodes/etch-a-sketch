# Etch Studio ✦

A playful paint studio that grew out of my Etch-a-Sketch project for [The Odin Project](https://www.theodinproject.com/). It runs in any browser, installs on a phone like an app, and ships as a native macOS app.

## Highlights

- **14 tools:** Pencil, Brush (reacts to speed and pen pressure), Calligraphy, Neon, Rainbow, Stardust, Spray, **Pixel grid** (the original Etch-a-Sketch idea), Eraser, an animated flood **Fill**, Eyedropper, Text, Shapes (line, rectangle, ellipse, triangle, star, heart) and **Water**.
- **Liquid canvas:** a real-time WebGL water simulation refracts your artwork. Drag to make ripples, turn on rain, then **freeze the ripples** into the picture.
- **Particles everywhere:** sparkle trails, star bursts, fill splashes, pixel pops, confetti when you save, and dust that falls off the canvas when you shake it.
- **Shake to clear,** just like the toy: press the button, or shake your phone.
- **Symmetry:** mirror, quad, 6-way radial and 8-way kaleidoscope.
- **12 effects with live previews:** Invert, Noir, Sepia, Hue Shift, Pop Art, Pixelate, Dreamy, Bloom, Glitch, Kaleido, Mirror and Swirl.
- **Papers:** white, cream, ink and void (neon looks best on the dark ones).
- Undo/redo, autosave, open, drag & drop or paste images, and save to PNG (on phones, this opens the share sheet).

## Use it

| Where | How |
|---|---|
| **Browser** | Open `index.html`, or serve the folder: `npm run serve` → <http://localhost:8080> |
| **Phone / tablet** | Open the hosted site, then *Share → Add to Home Screen* (iOS) or *Install app* (Android). It works offline. |
| **Mac app** | Download the `.dmg` (see below), open it and drag **Etch Studio** into **Applications**. |

### Getting the macOS DMG

The GitHub Actions workflow **Build macOS app (DMG)** builds two DMGs on a real Mac runner: `arm64` for Apple Silicon and `x64` for Intel.

1. Open the repo's **Actions** tab → *Build macOS app (DMG)* → the latest run.
2. Download the **Etch-Studio-macOS** artifact, unzip it, and open the DMG for your Mac.
3. Drag the app to Applications.

The app is ad-hoc signed, not notarized by Apple, so macOS warns you the first time you open it. **Right-click the app → Open → Open.** If macOS says the app "is damaged", run:

```bash
xattr -cr "/Applications/Etch Studio.app"
```

To build it yourself on a Mac: `npm install && npm run dist:mac` (the DMGs land in `dist/`).

## Controls

| Action | Mouse / keyboard | Touch |
|---|---|---|
| Draw with the second color | Right-click | Long-press a swatch to set it |
| Undo / Redo | ⌘Z / ⇧⌘Z (Ctrl on Windows) | Two-finger tap / three-finger tap |
| Brush size | `[` and `]` | Slider in the options sheet |
| Swap colors | `X` | Tap the back color chip |
| Cycle symmetry | `M` | Options sheet |
| Effects | `Shift+E` | Wand button |
| Tools | P B C N R D A G E F I T U W | Bottom dock |

## Tech

Plain HTML, CSS and JavaScript with no build step. It uses Canvas 2D for painting, WebGL for the water, a Service Worker and Web App Manifest for offline/PWA support, and Electron with electron-builder for the desktop app.

```
index.html        app shell
css/app.css       glass UI, animations, responsive layout
js/app.js         tools, stroke engine, history, UI wiring
js/water.js       height-field wave sim + refraction shader
js/fx.js          particle / overlay layer
js/filters.js     effects
js/icons.js       icon set
desktop/          Electron main process + signing hook
build/            app icon and DMG background
```

## License

Created as part of [The Odin Project](https://www.theodinproject.com/) curriculum. Available for educational purposes.
