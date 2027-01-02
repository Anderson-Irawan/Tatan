# Handoff: Tatan website

Draft 6, 29 December 2026. Written for Anderson and for a Claude Code session in VS Code that has no other context.

## Start here

1. Open the `tatan-website` folder in VS Code.
2. Open `index.html` with Live Server. There is nothing to install and no build step.
3. First message for Claude Code: "Read HANDOFF.md and README.md, then wait for my instruction. Change only what I ask for."

## What this is

A five-page site for Tatan, the tech company Anderson is starting with Andrew in Surabaya. Tatan brings simple systems to businesses that still run on older ones. The name comes from "tatanan", an order in which everything has its place. The target visitor is an Indonesian owner aged 40 to 50. The planned launch is 15 January 2027.

| Page | Colour | What it says |
|---|---|---|
| `index.html` | white | Tagline, how we think, which arm fits you |
| `lab.html` | orange | Lab makes the devices: Waiter Bot, digital price tags and promo screens |
| `studio.html` | blue | Studio connects the systems: AI systems, integrations, tatanCare |
| `hub.html` | pink | Hub sells finished products from Lab and Studio |
| `about.html` | red | The mission, three habits, the founders |

## The idea behind the motion

The owner's scattered pieces (stock book, order chats, till, price tags) are tidied, then Tatan's blocks lock in around them. Cream blocks are what the owner already has. Coloured blocks are Tatan. The four blocks on the home page are also links to the other four pages.

## Decisions Anderson has made

Do not change these without asking him.

1. Site language is English. The Indonesian version is in `tatan-website-draft-1.zip`.
2. No small labels above headings, no stray lines, no drop shadows. Separate things with colour, space and the interlocking squares. The three tones on a block are shading, not a shadow.
3. No cream backgrounds. `--beige` stays for the blocks and their progress squares only.
4. The halftone flows like liquid, close to the background on doubledashcreative.com, in one flat colour and with no gradients. He approved the pace: `SPEED = 1` and `DRIFT = [24, -11]` in `js/wave.js`.
5. Backgrounds stay soft. He asked for half the earlier strength.
6. Hand-coded HTML, CSS and JS in separate files. No frameworks, no inline styles or scripts.
7. No em dashes anywhere. Never use Instrument Serif.
8. Don't mention Fleet, Focus Buddy, Desk Buddy or Mie Mapan. KYNARA is a separate business. The third arm is Hub, not Store. Write tatanCare in exactly that casing. Waiter Bot is a working name.

## My picks, not confirmed by him

- The menu fixed at the bottom centre, and its dark bar.
- What replaced the cream in draft 6: white with a grey halftone (Waiter Bot, Custom projects, Tell Us the Problem), ink (Three Habits, the "Not sure you need technology?" tile, the strip under the products), red (Online shop tile), pale blue (guest speech bubbles), pale orange (price switch, Home panel on About).
- All the wording apart from his taglines, including the three habits on About.
- Which colour each page has.

## Where to change things

| To change | Go to |
|---|---|
| Colours, type sizes, spacing, motion timing | `:root` at the top of `css/base.css` |
| Halftone colour | `--dot`: default in `css/base.css`, dark version at the end of `css/pages.css` |
| Halftone pace, direction, shape size | `SPEED`, `DRIFT`, and `scale` and `sway` in `size()`, in `js/wave.js` |
| Block grid colour | `--grid`: in both CSS files |
| Block shapes, labels and links | `js/scenes.js`, drawn with `#` marks |
| Position and size of a block scene | `--at-x`, `--at-y`, `--fit-w`, `--fit-h` on its canvas in the CSS |
| The five steps of How We Think | text in `index.html`, movement in `keys` inside `process()` in `js/scenes.js` |
| The square that joins two sections | `--tab-fill` and `--tab-x` on the upper section |
| Menu, closing section and foot | repeated in all five HTML files, so change all five |

## Still missing

1. WhatsApp number and email, in the closing section of every page. Search for `class="todo"`.
2. Photos and roles for Anderson and Andrew, on `about.html`.
3. A web licence for Plantin MT Pro. It is read from the visitor's own computer and is not in this folder. Everyone else sees Georgia. Once there is a licensed web font, put its name first in `--title`.
4. A yes or no on adding Indonesian as a second language.
5. A domain and hosting. Nothing has been deployed.
6. Before launch, remove the `noindex` line from the head of each page.

Prices in the Lab and Studio demos are examples and are marked as examples on the page. Don't add clients, numbers, prices or contact details that Anderson hasn't given.

## Checked, and not checked

Checked:
- All five pages run in a simulated browser with no script errors, in normal and reduced motion. Links, buttons and image paths work there.
- Section layouts were looked at in a print engine. Draft 6 was checked at 1440 px (not Hub) and at 390 px (home, Lab and About).
- The liquid halftone ran on its own in Chrome on Windows at 60 frames a second.

Not checked:
- The full pages have not been seen in a real browser. Do this first.
- Real phones, Safari and Firefox.

Look at these first in the browser, at 1440 and 390 px wide:
1. The home page scroll through How We Think, with the text and blocks in step.
2. The bottom menu over white, dark and coloured sections. The new dark bar has only been checked in code.
3. The halftone behind text in Waiter Bot and Tell Us the Problem. In the print engine, Waiter Bot's text column came out too narrow at 390 px. That engine handles this grid badly, but confirm it in the browser.
4. The product shelf on Lab, where the strip is now ink.
5. The squares that join one section to the next.

## Related files in the Tatan project folder

- `brand-guidelines/`: logo, colour, type, voice and block rules (31 pages)
- `business-plan-v2/`: what Tatan sells, and `STYLE.md`
- `tatan-website-draft-1.zip` to `tatan-website-draft-5-liquid.zip`: earlier versions
