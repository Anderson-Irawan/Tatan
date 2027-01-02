# Tatan website, draft 6 (English, no cream backgrounds)

Continuing the build? Read `HANDOFF.md` first.

Plain HTML, CSS and JavaScript. No framework and no build step. Open `index.html` in a browser.

| File | What it holds |
|---|---|
| `index.html`, `lab.html`, `studio.html`, `hub.html`, `about.html` | The five pages |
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

- Plantin MT Pro shows only on computers that have it installed. Others see Georgia, or the phone's own serif. It needs a web licence (for example an Adobe Fonts kit).
- Remove the `noindex` line from each page's head.
- Prices in the Lab and Studio demos are examples, and are marked as examples on the page.
