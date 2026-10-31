// Integrity checks for the static pages and js/main.js.
// Run with:  node --test
// Plain regex over the HTML - the pages are hand-written and regular enough,
// and it keeps the project dependency-free.

import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const PAGES = ['index.html', 'menu.html', 'about.html', 'contact.html', 'game.html'];
const html = Object.fromEntries(PAGES.map((p) => [p, read(p)]));

// --- helpers --------------------------------------------------------------
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], m[2] ?? '']));

const menuItems = () => {
  const items = {};
  for (const [, id, body] of html['menu.html'].matchAll(/<article class="menu-item" id="([\w-]+)">([\s\S]*?)<\/article>/g)) {
    items[id] = {
      name: body.match(/<h3>(.*?)<\/h3>/)[1],
      price: Number(body.match(/<p class="price">(\d+) EGP<\/p>/)[1]),
      image: body.match(/<img src="([^"]+)"/)[1],
    };
  }
  return items;
};

const loadBaristaPicks = () => {
  const noop = () => {};
  const document = { documentElement: { classList: { add: noop } }, addEventListener: noop };
  return new Function('document', read('js/main.js') + '\n; return BARISTA_PICKS;')(document);
};

// --- page basics ----------------------------------------------------------
for (const page of PAGES) {
  test(`${page}: has lang, title, description, viewport and favicon`, () => {
    const src = html[page];
    assert.match(src, /<html lang="en">/);
    assert.match(src, /<title>[^<]+<\/title>/);
    assert.match(src, /<meta name="description" content="[^"]{20,}">/);
    assert.match(src, /<meta name="viewport"/);
    assert.match(src, /<link rel="icon"/);
    assert.equal(src.match(/<h1[\s>]/g)?.length, 1, 'exactly one <h1>');
  });

  test(`${page}: no inline script or style, so the CSP can stay strict`, () => {
    const src = html[page];
    const csp = src.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    assert.ok(!csp.includes('unsafe-inline'), `CSP allows unsafe-inline: ${csp}`);
    assert.ok(!/<script>/.test(src), 'inline <script> block');
    assert.ok(!/<style>/.test(src), 'inline <style> block');
    assert.ok(!/\son[a-z]+="/i.test(src), 'inline event handler attribute');
    assert.ok(!/\sstyle="/i.test(src), 'inline style attribute');
  });

  test(`${page}: every local link and asset exists`, () => {
    const refs = [...html[page].matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|#|data:)/.test(ref)) continue;
      const [path, fragment] = ref.split('#');
      assert.ok(existsSync(new URL(path, root)), `${page} -> ${ref}: file missing`);
      if (fragment) assert.match(read(path), new RegExp(`id="${fragment}"`), `${page} -> ${ref}: no such id`);
    }
  });

  test(`${page}: images have alt text and dimensions`, () => {
    for (const [tag] of html[page].matchAll(/<img\b[^>]*>/g)) {
      const a = attrs(tag);
      assert.ok('alt' in a, `missing alt: ${tag}`);
      assert.ok(a.width && a.height, `missing width/height (layout shift): ${tag}`);
    }
  });
}

test('CSS references resolve', () => {
  for (const sheet of ['css/style.css', 'css/game.css']) {
    for (const [, ref] of read(sheet).matchAll(/url\('([^']+)'\)/g)) {
      if (ref.startsWith('data:')) continue;
      assert.ok(existsSync(new URL(ref, new URL(sheet, root))), `${sheet} -> ${ref}`);
    }
  }
});

// --- Assistant Barista ----------------------------------------------------
test('every barista pick is a real menu item with matching name, price and photo', () => {
  const menu = menuItems();
  const picks = loadBaristaPicks();
  for (const [mood, pick] of Object.entries(picks)) {
    const item = menu[pick.id];
    assert.ok(item, `${mood}: "${pick.id}" is not on menu.html`);
    assert.equal(pick.name, item.name, `${mood}: name drifted from the menu`);
    assert.equal(pick.price, item.price, `${mood}: price drifted from the menu`);
    assert.equal(pick.image, item.image, `${mood}: photo differs from the menu card`);
  }
});

test('every mood button on the home page has a pick, and every pick has a button', () => {
  const picks = loadBaristaPicks();
  const moods = [...html['index.html'].matchAll(/data-mood="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...moods].sort(), Object.keys(picks).sort());
});

test('home page favourites match the menu', () => {
  const menu = Object.values(menuItems());
  const favourites = html['index.html'].match(/id="favourites-title"[\s\S]*?<\/section>/)[0];
  for (const [, name, price] of favourites.matchAll(/<h3>(.*?)<\/h3>\s*<p class="price">(\d+) EGP/g)) {
    const item = menu.find((m) => m.name === name);
    assert.ok(item, `favourite "${name}" is not on the menu`);
    assert.equal(item.price, Number(price), `favourite "${name}" price drifted`);
  }
});
