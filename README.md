# SZ Coffee

Pre-order website for **SZ Coffee**: Dalgona iced coffee made fresh in Borg El Arab, Egypt, and delivered to students' doors.

One drink (Dalgona Coffee, 16 oz) with three sugar levels at the same price. Customers fill in the order form, the site turns it into one message, and they send it to us on Instagram (or WhatsApp, once a number is set). Each order is also saved to a Google Sheet, and a small tool on our PC copies the orders into a local SQLite database with a sales report (setup: [`backend/SETUP.md`](backend/SETUP.md)). There's no payment on the site: payment is InstaPay or Vodafone Cash after we confirm, or cash on delivery.

![SZ Coffee home page](docs/screenshot-home.jpg)

## The Daily Grind

[`game.html`](game.html) is a small canvas arcade game: catch the falling coffee beans in an SZ iced coffee before you run out of lives. Mouse, touch or ← → / A D; P or Esc pauses, and the best score is kept in `localStorage`. It's drawn in code, no sprites, in the site's cream, chocolate and latte.

![The Daily Grind](docs/screenshot-game.jpg)

## Changing the price or how orders arrive

Everything that changes lives in [`js/config.js`](js/config.js):

| Setting | What it does |
|---|---|
| `price` | Price of one cup in EGP. Also update the `50 EGP` text in `index.html` (a test checks they match). |
| `ordersEndpoint` | Google Apps Script web app URL that saves orders. `''` turns saving off. |
| `orderChannel` | `'instagram'`, `'whatsapp'` or `'both'` |
| `whatsappNumber` | e.g. `'201012345678'`. Needed for WhatsApp. |
| `maxCups` | Most cups in one order |
| `sugarLevels`, `paymentMethods` | Must match the form in `index.html` (tested) |

## Structure

```
index.html          The whole site: hero, the drink, how it works, order form, FAQ
game.html           The Daily Grind game
css/game.css        Game styling
js/game.js          Game loop
css/style.css       Retro 70s styling: cream #FAE3A8, chocolate #330E07, latte #987854
js/config.js        Business settings
js/order.js         Order logic (totals, validation, message, links), no DOM
js/main.js          Form, stepper, saving and the order dialog
backend/            Google Apps Script that stores orders in a Sheet, plus SETUP.md
tools/              sz_orders.py: syncs the Sheet into orders.db and prints reports
assets/img/         Logo, stickers and icons from the SZ Coffee branding set
tests/              node --test suites
```

## Running and testing

No build step and no dependencies. Open `index.html`, or `python -m http.server 8000`.

```bash
node --test
python -m unittest discover -s tools
```

The tests check page basics (meta, strict CSP with no inline code, links, image sizes), that the prices and form match `js/config.js`, the order logic, the Apps Script (against fake Google services) and the PC order book. CI runs them on every push and pull request.
