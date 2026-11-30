// SZ Coffee order inbox: a Google Apps Script web app bound to a Google Sheet.
//
// The website POSTs each order here and it becomes one row in the "Orders"
// tab. The PC sync tool (tools/sz_orders.py) reads the rows back with a GET
// that must carry the secret SYNC_KEY. Setup steps: backend/SETUP.md.

// Leave '' when the script is opened from the sheet (Extensions > Apps
// Script). For a standalone script, put the sheet's id here: the long part
// of its URL between /d/ and /edit.
const SHEET_ID = '';
const SHEET_NAME = 'Orders';
const HEADERS = [
  'id', 'created_at', 'name', 'phone', 'address',
  'light', 'normal', 'extra', 'cups', 'price', 'total',
  'payment', 'time', 'notes',
];
const MAX_CUPS = 10;
const MAX_ORDERS_PER_MINUTE = 30;

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'bad json' });
  }
  // Bots fill every field, people never see this one.
  if (data.website) return json({ ok: true });
  if (tooManyOrders_()) return json({ ok: false, error: 'busy' });

  const cups = data.cups || {};
  const qty = (k) => Math.max(0, Math.min(MAX_CUPS, Math.floor(Number(cups[k]) || 0)));
  const light = qty('light');
  const normal = qty('normal');
  const extra = qty('extra');
  const count = light + normal + extra;
  const price = Math.max(0, Math.floor(Number(data.price) || 0));
  if (count < 1 || count > MAX_CUPS) return json({ ok: false, error: 'cups' });
  if (!String(data.name || '').trim() || !String(data.phone || '').trim()) {
    return json({ ok: false, error: 'missing fields' });
  }

  const id = /^SZ-[A-Z0-9]{4,12}$/.test(data.id) ? data.id : 'SZ-' + Utilities.getUuid().slice(0, 8).toUpperCase();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([
      text_(id), new Date().toISOString(), text_(data.name), text_(data.phone), text_(data.address),
      light, normal, extra, count, price, count * price,
      text_(data.payment), text_(data.time), text_(data.notes),
    ]);
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true, id: id });
}

// Used by the PC sync tool: ?key=SYNC_KEY
function doGet(e) {
  const key = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  if (!key || !e.parameter || e.parameter.key !== key) return json({ ok: false, error: 'unauthorized' });

  const values = sheet_().getDataRange().getDisplayValues();
  const header = values.shift() || [];
  const orders = values.map((row) => Object.fromEntries(header.map((h, i) => [h, row[i]])));
  return json({ ok: true, orders: orders });
}

// The leading apostrophe makes Sheets keep the value as plain text: phone
// numbers keep their leading 0, and nothing a customer types can become a
// formula.
function text_(value) {
  return "'" + String(value == null ? '' : value).trim().slice(0, 300);
}

function sheet_() {
  const book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = book.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function tooManyOrders_() {
  const cache = CacheService.getScriptCache();
  const bucket = 'orders-' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(bucket) || 0) + 1;
  cache.put(bucket, String(n), 120);
  return n > MAX_ORDERS_PER_MINUTE;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (Run > setup) to create the tab and a
// random sync key. The key is printed in the execution log.
function setup() {
  sheet_();
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('SYNC_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SYNC_KEY', key);
  }
  Logger.log('SYNC_KEY: ' + key);
}
