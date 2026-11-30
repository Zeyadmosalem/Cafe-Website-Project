"""SZ Coffee order book: copies orders from the Google Sheet into a local
SQLite database (orders.db, next to this file) and prints a sales report.

Usage (Python 3.9+, nothing to install):
    python sz_orders.py                 sync, then report (what the .bat runs)
    python sz_orders.py sync            copy new orders from the Sheet
    python sz_orders.py report          sales report from the local database
    python sz_orders.py pending         orders not yet marked done
    python sz_orders.py mark SZ-XXXX done|cancelled|new
    python sz_orders.py export          write orders.csv (opens in Excel)

Settings live in sz_orders_config.json next to this file:
    {"endpoint": "https://script.google.com/macros/s/.../exec", "key": "..."}
"""

import csv
import json
import sqlite3
import sys
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
CONFIG_PATH = HERE / "sz_orders_config.json"
DB_PATH = HERE / "orders.db"
STATUSES = ("new", "done", "cancelled")

try:
    from zoneinfo import ZoneInfo

    CAIRO = ZoneInfo("Africa/Cairo")
except Exception:  # Windows without the tzdata package
    CAIRO = timezone(timedelta(hours=2))

SCHEMA = """
CREATE TABLE IF NOT EXISTS orders (
    id          TEXT PRIMARY KEY,
    created_at  TEXT NOT NULL,   -- UTC, ISO 8601
    name        TEXT,
    phone       TEXT,
    address     TEXT,
    light       INTEGER NOT NULL DEFAULT 0,
    normal      INTEGER NOT NULL DEFAULT 0,
    extra       INTEGER NOT NULL DEFAULT 0,
    cups        INTEGER NOT NULL DEFAULT 0,
    price       INTEGER NOT NULL DEFAULT 0,
    total       INTEGER NOT NULL DEFAULT 0,
    payment     TEXT,
    time        TEXT,
    notes       TEXT,
    status      TEXT NOT NULL DEFAULT 'new',  -- yours: new / done / cancelled
    synced_at   TEXT
);
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS orders_phone ON orders(phone);
"""

FIELDS = ("created_at", "name", "phone", "address", "light", "normal", "extra",
          "cups", "price", "total", "payment", "time", "notes")
INT_FIELDS = {"light", "normal", "extra", "cups", "price", "total"}


def connect(path=DB_PATH):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.executescript(SCHEMA)
    return db


def load_config():
    if not CONFIG_PATH.exists():
        CONFIG_PATH.write_text(json.dumps({"endpoint": "", "key": ""}, indent=2), encoding="utf-8")
    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    if not config.get("endpoint") or not config.get("key"):
        sys.exit(f"Fill in endpoint and key in {CONFIG_PATH.name} first (see SETUP.md).")
    return config


def fetch_orders(config):
    url = config["endpoint"] + "?" + urllib.parse.urlencode({"key": config["key"]})
    with urllib.request.urlopen(url, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not data.get("ok"):
        sys.exit(f"The Sheet refused the request: {data.get('error')}. Check the key in {CONFIG_PATH.name}.")
    return data["orders"]


def clean(row):
    out = {}
    for f in FIELDS:
        value = str(row.get(f, "")).strip()
        if f in INT_FIELDS:
            try:
                value = int(float(value or 0))
            except ValueError:
                value = 0
        out[f] = value
    return out


def upsert(db, rows, now=None):
    """Adds new orders and refreshes existing ones. Never touches status,
    which is yours to set locally. Returns how many orders were new."""
    now = now or datetime.now(timezone.utc).isoformat(timespec="seconds")
    known = {r["id"] for r in db.execute("SELECT id FROM orders")}
    added = 0
    for row in rows:
        order_id = str(row.get("id", "")).strip()
        if not order_id:
            continue
        values = clean(row)
        if order_id in known:
            db.execute(f"UPDATE orders SET {', '.join(f'{f} = ?' for f in FIELDS)}, synced_at = ? WHERE id = ?",
                       [values[f] for f in FIELDS] + [now, order_id])
        else:
            db.execute(f"INSERT INTO orders (id, {', '.join(FIELDS)}, synced_at) VALUES (?, {', '.join('?' * len(FIELDS))}, ?)",
                       [order_id] + [values[f] for f in FIELDS] + [now])
            known.add(order_id)
            added += 1
    db.commit()
    return added


def local_time(iso):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(CAIRO)
    except ValueError:
        return None


def report(db, today=None):
    rows = [dict(r) for r in db.execute("SELECT * FROM orders WHERE status != 'cancelled' ORDER BY created_at")]
    lines = []
    if not rows:
        return "No orders yet."

    cups = sum(r["cups"] for r in rows)
    revenue = sum(r["total"] for r in rows)
    lines += ["SZ Coffee sales", "=" * 15,
              f"Orders: {len(rows)}   Cups: {cups}   Revenue: {revenue} EGP",
              f"Average order: {cups / len(rows):.1f} cups, {revenue / len(rows):.0f} EGP", ""]

    by_day = Counter()
    rev_day = Counter()
    for r in rows:
        t = local_time(r["created_at"])
        if t:
            by_day[t.date()] += r["cups"]
            rev_day[t.date()] += r["total"]
    today = today or datetime.now(CAIRO).date()
    lines.append("Last 14 days (cups, EGP)")
    for i in range(13, -1, -1):
        d = today - timedelta(days=i)
        lines.append(f"  {d:%a %d %b}  {by_day[d]:>3}  {rev_day[d]:>5}  {'#' * by_day[d]}")
    lines.append("")

    sugar = {k: sum(r[k] for r in rows) for k in ("light", "normal", "extra")}
    lines.append("Sugar: " + ", ".join(f"{k.title()} {v} ({v / cups:.0%})" for k, v in sugar.items() if cups))

    pay = Counter(r["payment"] or "?" for r in rows)
    lines.append("Payment: " + ", ".join(f"{k} {v}" for k, v in pay.most_common()))

    hours = Counter(t.hour for t in (local_time(r["created_at"]) for r in rows) if t)
    if hours:
        lines.append("Busiest order hours: " + ", ".join(f"{h:02d}:00 ({n})" for h, n in hours.most_common(3)))
    lines.append("")

    customers = {}
    for r in rows:
        c = customers.setdefault(r["phone"], {"name": r["name"], "orders": 0, "cups": 0, "spent": 0})
        c["name"] = r["name"] or c["name"]
        c["orders"] += 1
        c["cups"] += r["cups"]
        c["spent"] += r["total"]
    repeat = sum(1 for c in customers.values() if c["orders"] > 1)
    lines.append(f"Customers: {len(customers)}   Ordered more than once: {repeat}")
    lines.append("Top customers")
    for phone, c in sorted(customers.items(), key=lambda kv: (-kv[1]["cups"], kv[1]["name"]))[:10]:
        lines.append(f"  {c['name'][:20]:<20} {phone:<12} {c['orders']:>2} orders  {c['cups']:>3} cups  {c['spent']:>5} EGP")
    return "\n".join(lines)


def pending(db):
    rows = db.execute("SELECT * FROM orders WHERE status = 'new' ORDER BY created_at").fetchall()
    if not rows:
        return "No open orders."
    out = [f"Open orders: {len(rows)}"]
    for r in rows:
        t = local_time(r["created_at"])
        sugar = ", ".join(f"{r[k]} {k}" for k in ("light", "normal", "extra") if r[k])
        out.append(f"  {r['id']}  {t:%a %d %b %H:%M}  {r['name']} {r['phone']}  {sugar}  {r['total']} EGP {r['payment']}")
        out.append(f"      to: {r['address']}" + (f" | when: {r['time']}" if r["time"] else "") + (f" | note: {r['notes']}" if r["notes"] else ""))
    return "\n".join(out)


def mark(db, order_id, status):
    if status not in STATUSES:
        sys.exit(f"Status must be one of: {', '.join(STATUSES)}")
    n = db.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id.upper())).rowcount
    db.commit()
    return f"{order_id.upper()} marked {status}." if n else f"No order {order_id}."


def export(db, path=HERE / "orders.csv"):
    rows = db.execute("SELECT * FROM orders ORDER BY created_at").fetchall()
    # utf-8-sig so Excel shows Arabic names correctly
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        writer.writerow(rows[0].keys() if rows else ["id", *FIELDS, "status"])
        writer.writerows([tuple(r) for r in rows])
    return f"Wrote {len(rows)} orders to {path.name}."


def sync(db):
    added = upsert(db, fetch_orders(load_config()))
    return f"Synced: {added} new order{'s' if added != 1 else ''}."


def main(argv):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    db = connect()
    cmd = argv[0] if argv else "all"
    if cmd == "all":
        print(sync(db), "\n")
        print(pending(db), "\n")
        print(report(db))
    elif cmd == "sync":
        print(sync(db))
    elif cmd == "report":
        print(report(db))
    elif cmd == "pending":
        print(pending(db))
    elif cmd == "mark" and len(argv) == 3:
        print(mark(db, argv[1], argv[2]))
    elif cmd == "export":
        print(export(db))
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
