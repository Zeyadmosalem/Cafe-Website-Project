// Integrity checks for the static pages and js/main.js.
// Run with:  node --test
// Plain regex over the HTML - the pages are hand-written and regular enough,
// and it keeps the project dependency-free.

import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const PAGES = ['index.html', 'game.html'];
const html = Object.fromEntries(PAGES.map((p) => [p, read(p)]));

// --- helpers --------------------------------------------------------------
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], m[2] ?? '']));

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
      assert.ok(existsSync(new URL(ref, new URL(sheet, root))), `${sheet} -> ${ref}`);
    }
  }
});

// --- business settings ----------------------------------------------------
const loadConfig = () => new Function(read('js/config.js') + '\n; return SZ_CONFIG;')();

test('every price written in index.html matches js/config.js', () => {
  const { price } = loadConfig();
  const prices = [...html['index.html'].matchAll(/(\d+) EGP/g)].map((m) => Number(m[1]));
  assert.ok(prices.length > 0);
  for (const p of prices) assert.equal(p, price, 'index.html shows a price that differs from SZ_CONFIG.price');
});

test('the order form has a quantity input for every sugar level, and no others', () => {
  const ids = [...html['index.html'].matchAll(/id="qty-([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), loadConfig().sugarLevels.map((l) => l.id).sort());
});

test('the payment choices match js/config.js', () => {
  const methods = [...html['index.html'].matchAll(/name="payment" value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(methods, loadConfig().paymentMethods);
});

test('the CSP lets the page reach Google Apps Script and nothing else', () => {
  const csp = html['index.html'].match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /connect-src https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com;/);
});
