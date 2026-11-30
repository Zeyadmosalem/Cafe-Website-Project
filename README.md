# SZ Coffee

Pre-order website for **SZ Coffee**: Dalgona iced coffee made fresh in Borg El Arab, Egypt, and delivered to students' doors.

One drink (Dalgona Coffee, 16 oz) with three sugar levels at the same price. Customers fill in the order form, the site turns it into one message, and they send it to us on Instagram (or WhatsApp, once a number is set). There is no backend and no payment on the site: payment is InstaPay or Vodafone Cash after we confirm, or cash on delivery.

![SZ Coffee home page](docs/screenshot-home.jpg)

## Changing the price or how orders arrive

Everything that changes lives in [`js/config.js`](js/config.js):

| Setting | What it does |
|---|---|
| `price` | Price of one cup in EGP. Also update the `50 EGP` text in `index.html` (a test checks they match). |
| `orderChannel` | `'instagram'`, `'whatsapp'` or `'both'` |
| `whatsappNumber` | e.g. `'201012345678'`. Needed for WhatsApp. |
| `maxCups` | Most cups in one order |
| `sugarLevels`, `paymentMethods` | Must match the form in `index.html` (tested) |

## Structure

```
index.html          The whole site: hero, the drink, how it works, order form, FAQ
css/style.css       Retro 70s styling: cream #FAE3A8, chocolate #330E07, latte #987854
js/config.js        Business settings
js/order.js         Order logic (totals, validation, message, links), no DOM
js/main.js          Form, stepper and order dialog
assets/img/         Logo, stickers and icons from the SZ Coffee branding set
tests/              node --test suites
```

## Running and testing

No build step and no dependencies. Open `index.html`, or `python -m http.server 8000`.

```bash
node --test
```

The tests check page basics (meta, strict CSP with no inline code, links, image sizes), that the prices and form match `js/config.js`, and the order logic. CI runs them on every push and pull request.
