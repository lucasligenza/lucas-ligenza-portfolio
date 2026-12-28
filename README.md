# Lucas Ligenza's portfolio

A circuit board, drawn in glowing pixels and ASCII. A charge leaves the processor and runs down gold traces, waking a chip for everywhere I've worked and everything I've built, until it lights a sign at the end.

**[Visit the site](https://lucas-ligenza-portfolio.vercel.app/)**

![The top of the site: my name in pixel letters beside a processor full of ones and zeros, on a purple circuit board.](docs/images/preview.png)

## How it works

The page has no libraries. It is plain HTML and CSS, readable without JavaScript. One script paints the world behind it on canvas, three screen pixels to each drawn pixel.

- **The traces follow the page.** They are laid from the position of the stops, and laid again when the page changes shape.
- **The board is baked in tiles** as you reach them. Wiring, parts and unlit chips are drawn once.
- **Everything that moves is redrawn on one small canvas** about 30 times a second: the charge, the bits beside it, lit chips and the sign. It scrolls with the page, so nothing slides out of place.
- **The hardware beside each chip is about the work**: agents passing messages at IBM, registers flipping at Broadcom, logic gates for Pondputer. It wakes with its chip.
- **The circuit beside Pondputer works.** Flip its switches and swap its gates to light the lamp.
- **Two projects have their own pages**, each with its own board. Pondputer's has three small puzzles to play.
- **The wiring reacts.** It lights around the mouse and in rings from a click.
- **The terminal** takes commands and moves the charge, and answers questions with Claude from what the site already says.
- **The GitHub chip** lights a day for each day of public commits.
- **Sound is off until you turn it on.** Chips hum as they wake, and the gates click.
- **The recruiter view** is the same content on a plain page with no script.
- **Motion is optional.** The Pause button stops it, and it starts paused when your system asks for reduced motion. The charge still follows your scrolling.

## Change what it says

Experience, projects and skills are in [`src/content.cjs`](src/content.cjs). Add an entry to a list and its chip appears on the board. Logos are drawn as text in [`src/icons.cjs`](src/icons.cjs), one character per pixel.

| File | What it is |
| --- | --- |
| `src/content.cjs` | Every stop, and the skills |
| `src/icons.cjs` | Pixel logos |
| `src/pages.cjs` | The project pages |
| `src/index.html`, `src/page.html` | The pages around the stops |
| `src/style.css` | Layout, type and color |
| `src/stage.js` | The pixel engine: tiles, characters, glow, motion controls |
| `src/board.js` | The painted board |
| `src/facts.html` | The recruiter view |
| `src/sound.js` | Sounds, synthesized as they play |
| `src/terminal.js`, `api/ask.js`, `src/briefing.cjs` | The terminal, its answers and what it knows |
| `src/puzzle.js` | The puzzles on Pondputer's page |
| `src/github.js` | The GitHub chip |
| `src/play.js` | The circuit beside Pondputer |
| `src/motifs.js` | The small moving pictures beside each chip |
| `src/name.cjs`, `src/render.cjs` | Build-time drawing of the name and the stops |
| `scripts/build.cjs` | Assembles the pages in `dist/` |

The resume is `public/Lucas-Ligenza-Resume.pdf`. It is a public copy with no phone number, so check a new version for private details before replacing it.

## Run it

Requires Node.js 24.

```sh
npm ci
npm run build
npm run preview
```

Then open [localhost:4173](http://localhost:4173). `npm test` runs the checks on their own.

## Turn on the terminal's answers

Commands work without any setup. For questions, make an API key in the [Claude Console](https://platform.claude.com) in its own workspace with a monthly spend limit, then add it in Vercel as `ANTHROPIC_API_KEY` and redeploy. `ASK_MODEL` picks a different model.

## Credits

[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans), both under the SIL Open Font License 1.1. Their licenses are in `src/fonts/`. Company and school marks are pixel redrawings of their owners' logos.
