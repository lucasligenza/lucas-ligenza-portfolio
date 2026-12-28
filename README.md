# Lucas Ligenza's portfolio

A pond at night, drawn in glowing pixels and ASCII. Scroll to walk a lantern-lit stone path through my experience, then follow a koi down a current of ones and zeros through my projects.

**[Visit the site](https://lucas-ligenza-portfolio.vercel.app/)**

![The top of the site: my name in lantern-gold pixel letters on a pond, beside a moon that dissolves into ASCII characters.](docs/images/pond-preview.png)

The look borrows from [Pondputer](https://pondputer.com), my game about building a computer in a koi pond.

## How it works

There are no runtime dependencies. The page is plain HTML and CSS, readable without JavaScript. One script paints the world behind it on canvas, three screen pixels to each drawn pixel.

- **The paths follow the page.** Each path is laid from the position of its stops, and laid again when the page changes shape, such as when a project's details open.
- **The ground is baked in tiles** as you reach them. Water, shore, stones and lily pads are drawn once.
- **Everything that moves is redrawn on one small canvas** about 30 times a second: ASCII grass and water, koi, lanterns and the campfire. It scrolls with the page, so nothing slides out of place.
- **Motion is optional.** The Pause button stops it, and it starts paused when your system asks for reduced motion. The paths still follow your scrolling.

## Change what it says

Experience, projects and interests are in [`src/content.cjs`](src/content.cjs). Add an entry to a list and its stop appears on the path. Icons are drawn as text in [`src/icons.cjs`](src/icons.cjs), one character per pixel.

| File | What it is |
| --- | --- |
| `src/content.cjs` | The stops on both paths, and the interests |
| `src/icons.cjs` | Pixel icons |
| `src/index.html` | The page around the paths |
| `src/style.css` | Layout, type and color |
| `src/pond.js` | The painted world |
| `src/name.cjs`, `src/render.cjs` | Build-time drawing of the name and the stops |
| `scripts/build.cjs` | Assembles one self-contained page in `dist/` |

## Run it

Requires Node.js 24.

```sh
npm run build
npm run preview
```

Then open [localhost:4173](http://localhost:4173). `npm test` runs the checks on their own.

## Credits

[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans), both under the SIL Open Font License 1.1. Their licenses are in `src/fonts/`.
