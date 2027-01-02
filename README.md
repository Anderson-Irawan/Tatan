# Tatan website, draft 10 (puzzle home page, Wirely demo)

Continuing the build? Read `HANDOFF.md` first.

Plain HTML, CSS and JavaScript. No framework and no build step. Open `index.html` in a browser.

| File | What it holds |
|---|---|
| `index.html`, `waiter-bot.html`, `wirely.html`, `hub.html`, `about.html` | The five pages |
| `css/home-board.css`, `js/board.js`, `js/mosaic.js` | The home page puzzle. The layout is the grid in the CSS; `board.js` cuts the edges and keeps a flat version; `mosaic.js` draws it in 3D with three.js |
| `css/demo.css`, `js/demo.js` | The Wirely demo. How to swap in a real screen recording is at the top of `demo.js` |
| `js/vendor/anime.umd.min.js` | anime.js 4.5.0, MIT licence, used only by the Wirely demo |
| `css/base.css` | Colours, type sizes, spacing, buttons, the menu, the closing section and the foot |
| `css/pages.css` | Each page's own sections |
| `js/blocks.js` | The 3D block engine: outline, turning, shading, spring motion, dragging |
| `js/scenes.js` | Every block scene. Shapes are drawn with `#` marks, so you can edit them by eye |
| `js/wave.js` | The liquid halftone. Colour comes from `--dot` in the CSS; `SPEED` and `DRIFT` at the top set the pace and the current |
| `js/site.js` | Page changes, the scroll story and the small demos |
| `js/puzzle.js`, `css/puzzle.css`, `assets/puzzle/` | The 3D puzzle pieces under "Think Tatanic Today". Needs a local server and an internet connection (three.js); otherwise a still image shows. `puzzle-demo.html` shows every set |
| `icons/` | Website icons: 1x, 2x, 3x, and 512px in `icons/large/` |
| `img/`, `fonts/` | Logo files and block art from the brand guidelines, and Poppins (OFL) |

## Backgrounds

- Liquid halftone: add `<canvas class="wave" aria-hidden="true"></canvas>` as the first thing in a section. Used on white sections, and on ink in Three Habits.
- Block grid: give a block scene a `--grid` colour in the CSS. One square is one cube, so the pieces land on it.
- Both stand still when a visitor asks for less motion, and pause off screen.

## Still to fill in

Search for `class="todo"` to find each one.

- WhatsApp number and email, at the foot of every page
- Photos and roles for Anderson and Andrew, on `about.html`

## Before it goes live

- Remove the `noindex` line from each page's head.
- Prices in the Lab and Studio demos are examples, and are marked as examples on the page.
- Plantin MT Pro is used only for "Think Tatanic Today." It shows on computers that have it installed; others see Georgia or their own serif. It needs a web licence (for example an Adobe Fonts kit).
