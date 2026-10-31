# The Cafe

Static site for a fictional coffee shop — hand-written HTML, CSS and JavaScript. No frameworks, no build step, no dependencies.

**[Live site →](https://zeyadmosalem.github.io/Cafe-Website-Project/)**
[![Tests](https://github.com/Zeyadmosalem/Cafe-Website-Project/actions/workflows/test.yml/badge.svg)](https://github.com/Zeyadmosalem/Cafe-Website-Project/actions/workflows/test.yml)

![The Cafe home page](docs/screenshot-home.jpg)

## What's here

**The Daily Grind** — [`game.html`](game.html) · [play it →](https://zeyadmosalem.github.io/Cafe-Website-Project/game.html)

![The Daily Grind](docs/screenshot-game.jpg)

A canvas arcade game written from scratch, no game library. Catch falling coffee beans in a mug before you run out of lives. The mug is drawn with bezier curves and layered linear/radial gradients rather than a sprite; misses trigger a screen shake, and catches spawn a two-type particle system (splash and steam, with different gravity). Difficulty scales with score by raising fall speed and tightening the spawn interval.

Plays with a mouse, touch, or the keyboard (← → / A D). P or Esc pauses, and the game pauses itself when you switch tabs. Your best score is kept in `localStorage`.

**Assistant Barista** — [`index.html`](index.html)

A native `<dialog>` that recommends something from the menu based on your mood. Every pick is a real menu item, shown with its photo and price and linked straight to its card on the menu page. A test keeps the picks in sync with `menu.html`.

**Content pages** — home, menu, about, contact. Ten items priced in EGP, grouped into Coffee and Bakery & Sweets. If a photo fails to load, its slot falls back to a coffee-coloured block so the grid never collapses.

## Design

One stylesheet, [`css/style.css`](css/style.css), built on CSS custom properties rather than a framework:

| Token | Value | |
|---|---|---|
| `--color-primary` | `#6F4E37` | coffee bean |
| `--color-secondary` | `#A67B5B` | latte |
| `--color-accent` | `#C19A6B` | caramel |
| `--color-bg` | `#FDFBF7` | cream |
| `--color-text` | `#4A3B32` | dark roast |

Playfair Display for headings, Lora for body. Fluid type with `clamp()`, CSS Grid layouts, and a collapsible nav below 768px.

**Accessibility:** skip link, visible focus outlines, `aria-current` navigation, a focus-trapping dialog, a fully keyboard-playable game, and `prefers-reduced-motion` support. Hover effects only apply on devices that can hover, so taps don't leave buttons stuck.

## Structure

```
index.html               Home — hero, favourites, barista dialog, game teaser, hours
menu.html                Ten items in two categories, anchor-linkable cards
about.html               Story page
contact.html             Info and a demo contact form
game.html                The Daily Grind markup
css/style.css            Site styling
css/game.css             Game styling
js/main.js               Nav toggle, barista picks + dialog, image fallbacks, contact form
js/game.js               Game loop
assets/images/           Photography, logo and favicons
tests/game.test.mjs      Characterisation tests for the game loop
tests/site.test.mjs      Page integrity: meta, CSP, links, images, menu/barista sync
.github/workflows/       CI — runs the tests
docs/                    README screenshots
```

## Running locally

No build step. Open `index.html` directly, or serve the folder:

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

## Tests

Two suites, no dependencies, just the Node built-in test runner:

- **`game.test.mjs`** loads `js/game.js` against a stubbed DOM and canvas and exercises the real classes: frame-rate independence, the collision box, HiDPI scaling, keyboard movement, and best-score storage (including when storage throws).
- **`site.test.mjs`** checks every page: it has a title, description, favicon and a single `<h1>`; it has no inline script or style (so the CSP can forbid them); every local link, asset and `#fragment` resolves; every image has alt text and dimensions; and every Assistant Barista pick and home-page favourite matches the menu's name, price and photo.

```bash
node --test
```

CI runs them on every push and pull request.

## Notes

- **The contact form is a demo.** The cafe is fictional, so there is no inbox behind it and the form says as much rather than pretending to send.
- **Strict Content-Security-Policy.** No page uses inline scripts, inline styles or event-handler attributes, so the CSP omits `'unsafe-inline'` and allows only same-origin code plus Google Fonts. `site.test.mjs` fails if anything inline creeps back in.
- **Images** are capped at the size they're displayed at and carry explicit dimensions, so there's no layout shift. The photo set went from 5.2 MB to 1.5 MB.

## Author

**Zeyad M. Salem** — [GitHub](https://github.com/Zeyadmosalem) · [LinkedIn](https://www.linkedin.com/in/zeyadmosalem/)
