// Runs backend/apps-script.gs against small fakes of the Google services.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const source = readFileSync(new URL('../backend/apps-script.gs', import.meta.url), 'utf8');

function load({ key = 'secret' } = {}) {
  const rows = [];
  const props = { SYNC_KEY: key };
  const cache = {};
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: (r) => rows.push(r),
    setFrozenRows: () => {},
    // Sheets shows a leading apostrophe as plain text without it.
    getDataRange: () => ({ getDisplayValues: () => rows.map((r) => r.map((v) => String(v).replace(/^'/, ''))) }),
  };
  const fakes = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    Utilities: { getUuid: () => '1234abcd-0000-0000-0000-000000000000' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }) },
    Logger: { log: () => {} },
  };
  const api = new Function(...Object.keys(fakes), source + '\n; return { doPost, doGet };')(...Object.values(fakes));
  return { ...api, rows };
}

const post = (app, body) => app.doPost({ postData: { contents: JSON.stringify(body) } });
const order = {
  id: 'SZ-ABC12345', cups: { light: 1, normal: 2, extra: 0 }, price: 50,
  name: 'Mona', phone: '01012345678', address: 'Dorm 3', payment: 'InstaPay', time: '', notes: '=HYPERLINK("x")',
};

test('saves an order as one row, with totals worked out on the server', () => {
  const app = load();
  assert.deepEqual(post(app, order), { ok: true, id: 'SZ-ABC12345' });
  assert.equal(app.rows.length, 2); // header + order
  const [row] = app.doGet({ parameter: { key: 'secret' } }).orders;
  assert.equal(row.cups, '3');
  assert.equal(row.total, '150');
  assert.equal(row.phone, '01012345678');
  assert.equal(app.rows[1][13], `'=HYPERLINK("x")`, 'text is stored as text, never as a formula');
});

test('clamps cups and rejects empty or bad orders', () => {
  const app = load();
  assert.equal(post(app, { ...order, cups: { normal: 0 } }).ok, false);
  assert.equal(post(app, { ...order, cups: { normal: 99 } }).ok, true); // clamped to 10
  assert.equal(app.rows[1][8], 10);
  assert.equal(post(app, { ...order, name: ' ' }).ok, false);
  assert.equal(app.doPost({ postData: { contents: 'not json' } }).ok, false);
});

test('ignores the spam trap and replaces malformed ids', () => {
  const app = load();
  assert.equal(post(app, { ...order, website: 'spam' }).ok, true);
  assert.equal(app.rows.length, 0);
  assert.equal(post(app, { ...order, id: 'drop table' }).id, 'SZ-1234ABCD');
});

test('reading orders needs the sync key', () => {
  const app = load();
  post(app, order);
  assert.equal(app.doGet({ parameter: {} }).ok, false);
  assert.equal(app.doGet({ parameter: { key: 'wrong' } }).ok, false);
  assert.equal(load({ key: null }).doGet({ parameter: { key: '' } }).ok, false);
  assert.equal(app.doGet({ parameter: { key: 'secret' } }).orders.length, 1);
});
