# Lucas Ligenza's portfolio

A pond at night, drawn in glowing pixels and ASCII. A koi leads the way down a current of ones and zeros, from the moon's reflection, past where I've worked and what I've built, to a campfire on the far shore.

**[Visit the site](https://lucas-ligenza-portfolio.vercel.app/)**

![The top of the site: my name in pixel letters on dark water, beside a moon made of ASCII characters and a koi setting off down a current.](docs/images/pond-preview.png)

## How it works

There are no runtime dependencies. The page is plain HTML and CSS, readable without JavaScript. One script paints the world behind it on canvas, three screen pixels to each drawn pixel.

- **The current follows the page.** It is laid from the position of the stops, and laid again when the page changes shape.
- **The ground is baked in tiles** as you reach them. Water, banks, pools and lily pads are drawn once.
- **Everything that moves is redrawn on one small canvas** about 30 times a second: ASCII grass and water, the moon, koi, ripples and the campfire. It scrolls with the page, so nothing slides out of place.
- **Motion is optional.** The Pause button stops it, and it starts paused when your system asks for reduced motion. The koi still follows your scrolling.

## Change what it says

Experience and projects are in [`src/content.cjs`](src/content.cjs). Add an entry to a list and its stop appears on the current. Logos are drawn as text in [`src/icons.cjs`](src/icons.cjs), one character per pixel.

| File | What it is |
| --- | --- |
| `src/content.cjs` | Every stop |
| `src/icons.cjs` | Pixel logos |
| `src/index.html` | The page around the stops |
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

[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans), both under the SIL Open Font License 1.1. Their licenses are in `src/fonts/`. Company and school marks are pixel redrawings of their owners' logos.
