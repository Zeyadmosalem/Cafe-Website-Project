// Tests for the pure order logic in js/order.js.
// Run with:  node --test

import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const lib = new Function(
  read('js/config.js') + read('js/order.js') +
  '\n; return { makeOrderId, orderPayload, hasOrdersEndpoint, SZ_CONFIG, countCups, orderTotal, validateOrder, buildOrderMessage, whatsappLink, instagramLink, orderChannels };'
)();

const base = () => ({
  cups: { light: 1, normal: 2, extra: 0 },
  name: ' Mona ',
  phone: '010 1234 5678',
  address: 'Dorm 3, room 214',
  time: '',
  payment: 'InstaPay',
  notes: '',
});

test('total is cups times the configured price', () => {
  assert.equal(lib.countCups(base().cups), 3);
  assert.equal(lib.orderTotal(base().cups), 3 * lib.SZ_CONFIG.price);
  assert.equal(lib.orderTotal(base().cups, { ...lib.SZ_CONFIG, price: 50 }), 150);
});

test('a complete order is valid', () => {
  assert.deepEqual(lib.validateOrder(base()), []);
});

test('rejects empty orders, too many cups and missing details', () => {
  const empty = { ...base(), cups: { light: 0, normal: 0, extra: 0 } };
  assert.match(lib.validateOrder(empty).join(), /at least one cup/);

  const tooMany = { ...base(), cups: { normal: lib.SZ_CONFIG.maxCups + 1 } };
  assert.match(lib.validateOrder(tooMany).join(), /up to/);

  const blank = { ...base(), name: '  ', address: '', phone: '123', payment: 'Bitcoin' };
  assert.equal(lib.validateOrder(blank).length, 4);
});

test('the message lists cups, total and delivery details, and skips empty optional fields', () => {
  const msg = lib.buildOrderMessage(base());
  assert.match(msg, /1 x Light sugar, 2 x Normal sugar/);
  assert.doesNotMatch(msg, /Extra/);
  assert.match(msg, new RegExp(`Total: ${3 * lib.SZ_CONFIG.price} EGP`));
  assert.match(msg, /Name: Mona\n/);
  assert.match(msg, /Phone: 01012345678/);
  assert.doesNotMatch(msg, /Preferred time|Notes/);

  const withExtras = lib.buildOrderMessage({ ...base(), time: 'after 2 pm', notes: 'less ice' });
  assert.match(withExtras, /Preferred time: after 2 pm\nNotes: less ice$/);
});

test('cash on delivery is a valid payment and shows in the message', () => {
  const order = { ...base(), payment: 'Cash on delivery' };
  assert.deepEqual(lib.validateOrder(order), []);
  assert.match(lib.buildOrderMessage(order), /Paying with: Cash on delivery/);
});

test('links', () => {
  assert.equal(lib.instagramLink(), 'https://ig.me/m/szcoffee.eg');
  const cfg = { ...lib.SZ_CONFIG, whatsappNumber: '201012345678' };
  assert.equal(lib.whatsappLink('a & b', cfg), 'https://wa.me/201012345678?text=a%20%26%20b');
});

test('channels fall back to Instagram when no WhatsApp number is set', () => {
  const cfg = (orderChannel, whatsappNumber = '') => ({ ...lib.SZ_CONFIG, orderChannel, whatsappNumber });
  assert.deepEqual(lib.orderChannels(cfg('instagram')), ['instagram']);
  assert.deepEqual(lib.orderChannels(cfg('whatsapp')), ['instagram']);
  assert.deepEqual(lib.orderChannels(cfg('whatsapp', '201012345678')), ['whatsapp']);
  assert.deepEqual(lib.orderChannels(cfg('both', '201012345678')), ['whatsapp', 'instagram']);
});

test('order ids are short, upper-case and match what the Sheet accepts', () => {
  const id = lib.makeOrderId(Date.UTC(2026, 11, 1), () => 0.5);
  assert.match(id, /^SZ-[A-Z0-9]{4,12}$/);
  assert.notEqual(lib.makeOrderId(1, () => 0), lib.makeOrderId(2, () => 0));
});

test('the message carries the order id when there is one', () => {
  assert.match(lib.buildOrderMessage({ ...base(), id: 'SZ-ABC123' }), /^Hi SZ Coffee! New pre-order SZ-ABC123:/);
});

test('payload sends every sugar level, the price and trimmed fields', () => {
  const p = lib.orderPayload({ ...base(), id: 'SZ-ABC123', time: ' 3pm ' });
  assert.deepEqual(p.cups, { light: 1, normal: 2, extra: 0 });
  assert.equal(p.price, lib.SZ_CONFIG.price);
  assert.equal(p.name, 'Mona');
  assert.equal(p.phone, '01012345678');
  assert.equal(p.time, '3pm');
  assert.equal(p.website, '');
});

test('only an Apps Script web app URL turns saving on', () => {
  const cfg = (ordersEndpoint) => ({ ...lib.SZ_CONFIG, ordersEndpoint });
  assert.equal(lib.hasOrdersEndpoint(cfg('')), false);
  assert.equal(lib.hasOrdersEndpoint(cfg('https://evil.example/exec')), false);
  assert.equal(lib.hasOrdersEndpoint(cfg('https://script.google.com/macros/s/AKfy-cb_123/exec')), true);
});
