# The Cafe

Static site for a fictional coffee shop — hand-written HTML, CSS and JavaScript. No frameworks, no build step, no dependencies.

**[Live site →](https://zeyadmosalem.github.io/Cafe-Website-Project/)**
[![Tests](https://github.com/Zeyadmosalem/Cafe-Website-Project/actions/workflows/test.yml/badge.svg)](https://github.com/Zeyadmosalem/Cafe-Website-Project/actions/workflows/test.yml)

![The Cafe home page](docs/screenshot-home.jpg)

## What's here

**The Daily Grind** — [`game.html`](game.html) · [play it →](https://zeyadmosalem.github.io/Cafe-Website-Project/game.html)

![The Daily Grind](docs/screenshot-game.jpg)

A canvas arcade game written from scratch, no game library. Catch falling coffee beans in a mug before you run out of lives. The mug is drawn with bezier curves and layered linear/radial gradients rather than a sprite; misses trigger a screen shake, and catches spawn a two-type particle system (splash and steam, with different gravity). Difficulty scales with score by raising fall speed and tightening the spawn interval.

**Assistant Barista** — [`index.html`](index.html)

A modal that recommends a drink from a mood picked out of four options. Small, but it's the one piece of state on the site.

**Content pages** — home, menu, about, contact. Nine menu items priced in EGP, with image fallbacks so the layout survives a missing asset.

## Design

One stylesheet, [`css/style.css`](css/style.css), built on CSS custom properties rather than a framework:

| Token | Value | |
|---|---|---|
| `--color-primary` | `#6F4E37` | coffee bean |
| `--color-secondary` | `#A67B5B` | latte |
| `--color-accent` | `#C19A6B` | caramel |
| `--color-bg` | `#FDFBF7` | cream |
| `--color-text` | `#4A3B32` | dark roast |

Playfair Display for headings, Lora for body. Responsive with CSS Grid and a single breakpoint at 768px.

## Structure

```
index.html               Home — hero, intro, barista modal, game teaser
menu.html                Nine items, responsive grid
about.html               Story page
contact.html             Info and a demo contact form
game.html                The Daily Grind (self-contained: markup, styles, game loop)
css/style.css            All site styling
js/main.js               Barista modal + contact form
assets/images/           Photography and logo
tests/game.test.mjs      Characterisation tests for the game loop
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

The game loop has characterisation tests covering frame-rate independence, the
collision box, and HiDPI canvas scaling. They parse `game.html`, stub the DOM and
canvas, and exercise the real classes — no dependencies, just the Node built-in
test runner:

```bash
node --test
```

CI runs them on every push and pull request.

## Notes

- **The contact form is a demo.** The cafe is fictional, so there is no inbox behind it and the form says as much rather than pretending to send.
- **Menu images fall back** to generated placeholders if an asset is missing, so the grid never collapses.
- The game page is deliberately self-contained — markup, styles and the ~330-line game loop all live in `game.html`.

## Author

**Zeyad M. Salem** — [GitHub](https://github.com/Zeyadmosalem) · [LinkedIn](https://www.linkedin.com/in/zeyadmosalem/)
