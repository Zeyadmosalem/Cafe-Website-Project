// Characterisation tests for the game loop in game.html.
// Run with:  node --test
// Uses only the Node built-in test runner - the project has no dependencies.

import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const html = readFileSync(new URL('../game.html', import.meta.url), 'utf8');
const src = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// --- minimal DOM/canvas stubs -------------------------------------------
const noop = () => {};
const ctxCalls = [];
const ctx = new Proxy({}, {
  get: (t, k) => {
    if (k === 'setTransform') return (...a) => ctxCalls.push(['setTransform', ...a]);
    if (k === 'clearRect') return (...a) => ctxCalls.push(['clearRect', ...a]);
    if (k === 'translate') return (...a) => ctxCalls.push(['translate', ...a]);
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop: noop });
    return typeof k === 'string' ? noop : undefined;
  },
  set: () => true,
});
const el = () => ({
  getContext: () => ctx, addEventListener: noop,
  classList: { add: noop, remove: noop }, style: {},
  innerHTML: '', innerText: '', width: 0, height: 0,
});
const document = { getElementById: el, addEventListener: noop, getElementsByClassName: () => [el()], querySelectorAll: () => [] };
const window = { innerWidth: 1000, innerHeight: 800, devicePixelRatio: 2, addEventListener: noop };

const factory = new Function('document', 'window', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout',
  src + '\n; return { Bean, Mug, Particle, checkCollision, resize, get dpr(){return dpr}, get width(){return width} };');
const g = factory(document, window, noop, noop, noop);

// --- tests ---------------------------------------------------------------
test('H2: fall distance over 1 second is refresh-rate independent', () => {
  const fall = (fps) => {
    const b = new g.Bean(); b.y = 0; b.speedY = 4;
    const dt = 60 / fps;
    for (let i = 0; i < fps; i++) b.update(dt);
    return b.y;
  };
  const at60 = fall(60), at144 = fall(144), at30 = fall(30);
  assert.ok(Math.abs(at60 - at144) < 0.001, `60Hz=${at60} vs 144Hz=${at144}`);
  assert.ok(Math.abs(at60 - at30) < 0.001, `60Hz=${at60} vs 30Hz=${at30}`);
  assert.equal(Math.round(at60), 240, 'speedY 4 x 60 frames = 240px');
});

test('H2: dt=1 reproduces the old per-frame behaviour exactly', () => {
  const b = new g.Bean(); b.y = 0; b.speedY = 3.5; b.rotation = 0; b.rotationSpeed = 0.05;
  b.update(1);
  assert.equal(b.y, 3.5);
  assert.equal(b.rotation, 0.05);
});

test('H2: particle life decays at the same rate per second on any refresh rate', () => {
  const life = (fps) => {
    const p = new g.Particle(0, 0, 'splash');
    const dt = 60 / fps;
    for (let i = 0; i < fps; i++) p.update(dt);
    return p.life;
  };
  assert.ok(Math.abs(life(60) - life(144)) < 1e-9, `${life(60)} vs ${life(144)}`);
});

test('H2: mug lerp is clamped so a long frame cannot overshoot the target', () => {
  // inputX defaults to width/2 after resize(), so the target is the centre.
  const target = g.width / 2;
  const m = new g.Mug(); m.x = 0;
  m.update(100);                    // absurd frame gap: unclamped this was x += dx*15
  assert.equal(m.x, target, 'lands exactly on target, never past it');

  const m2 = new g.Mug(); m2.x = 0;
  m2.update(1);                     // normal frame: unchanged 0.15 easing
  assert.ok(Math.abs(m2.x - target * 0.15) < 1e-9, `one-frame ease: ${m2.x}`);
});

test('H5: canvas is backed by device pixels and the transform matches', () => {
  assert.equal(g.dpr, 2);
  const st = ctxCalls.filter(c => c[0] === 'setTransform').at(-1);
  assert.deepEqual(st, ['setTransform', 2, 0, 0, 2, 0, 0]);
});

test('R6: checkCollision uses its parameter, not the module-level mug', () => {
  const cup = { x: 500, y: 600, width: 100 };
  assert.equal(g.checkCollision({ x: 500, y: 610, size: 12 }, cup), true,  'centred hit');
  assert.equal(g.checkCollision({ x: 500, y: 100, size: 12 }, cup), false, 'far above');
  assert.equal(g.checkCollision({ x: 900, y: 610, size: 12 }, cup), false, 'far right');
  assert.equal(g.checkCollision({ x: 459, y: 610, size: 12 }, cup), false, 'just outside left edge');
  assert.equal(g.checkCollision({ x: 461, y: 610, size: 12 }, cup), true,  'just inside left edge');
});

test('H3: opaque-canvas flag is gone', () => {
  assert.ok(!/getContext\('2d',\s*\{\s*alpha:\s*false\s*\}\)/.test(src));
});

test('H4: screen shake no longer uses a detached setTimeout transform reset', () => {
  assert.ok(!/setTimeout\(\(\)\s*=>\s*ctx\.setTransform/.test(src));
  assert.ok(/shakeUntil = timestamp \+ 100;/.test(src));
});
