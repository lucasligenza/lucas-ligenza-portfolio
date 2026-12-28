# Lucas Ligenza's portfolio

A circuit board, drawn in glowing pixels and ASCII. A charge leaves the processor and runs down gold traces, waking a chip for everywhere I've worked and everything I've built, until it lights a sign at the end.

**[Visit the site](https://lucas-ligenza-portfolio.vercel.app/)**

![The top of the site: my name in pixel letters on dark water, beside a processor full of ones and zeros, on a purple circuit board.](docs/images/preview.png)

## How it works

There are no runtime dependencies. The page is plain HTML and CSS, readable without JavaScript. One script paints the world behind it on canvas, three screen pixels to each drawn pixel.

- **The traces follow the page.** They are laid from the position of the stops, and laid again when the page changes shape.
- **The board is baked in tiles** as you reach them. Wiring, parts and unlit chips are drawn once.
- **Everything that moves is redrawn on one small canvas** about 30 times a second: the charge, the bits beside it, lit chips and the sign. It scrolls with the page, so nothing slides out of place.
- **Motion is optional.** The Pause button stops it, and it starts paused when your system asks for reduced motion. The charge still follows your scrolling.

## Change what it says

Experience and projects are in [`src/content.cjs`](src/content.cjs). Add an entry to a list and its chip appears on the board. Logos are drawn as text in [`src/icons.cjs`](src/icons.cjs), one character per pixel.

| File | What it is |
| --- | --- |
| `src/content.cjs` | Every stop |
| `src/icons.cjs` | Pixel logos |
| `src/index.html` | The page around the stops |
| `src/style.css` | Layout, type and color |
| `src/board.js` | The painted board |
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
