import sqlite3
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import sz_orders as so  # noqa: E402

ROW = {"id": "SZ-ABC12345", "created_at": "2026-12-01T08:30:00.000Z", "name": "Mona", "phone": "01012345678",
       "address": "Dorm 3", "light": "1", "normal": "2", "extra": "0", "cups": "3", "price": "50",
       "total": "150", "payment": "Cash on delivery", "time": "", "notes": ""}


class OrderBookTest(unittest.TestCase):
    def setUp(self):
        self.db = so.connect(":memory:")

    def test_upsert_adds_once_and_keeps_local_status(self):
        self.assertEqual(so.upsert(self.db, [ROW]), 1)
        so.mark(self.db, "sz-abc12345", "done")
        self.assertEqual(so.upsert(self.db, [ROW, {**ROW, "id": "SZ-XYZ"}]), 1)
        rows = {r["id"]: dict(r) for r in self.db.execute("SELECT * FROM orders")}
        self.assertEqual(rows["SZ-ABC12345"]["status"], "done")
        self.assertEqual(rows["SZ-ABC12345"]["total"], 150)
        self.assertEqual(rows["SZ-ABC12345"]["phone"], "01012345678")

    def test_bad_numbers_and_missing_ids(self):
        so.upsert(self.db, [{**ROW, "cups": "abc"}, {**ROW, "id": ""}])
        self.assertEqual(self.db.execute("SELECT cups FROM orders").fetchall()[0][0], 0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 1)

    def test_report_skips_cancelled(self):
        so.upsert(self.db, [ROW, {**ROW, "id": "SZ-2", "phone": "01111111111", "name": "Ali"}])
        so.mark(self.db, "SZ-2", "cancelled")
        text = so.report(self.db, today=date(2026, 12, 1))
        self.assertIn("Orders: 1   Cups: 3   Revenue: 150 EGP", text)
        self.assertIn("Normal 2 (67%)", text)
        self.assertNotIn("Ali", text)

    def test_pending_and_empty(self):
        self.assertEqual(so.report(self.db), "No orders yet.")
        so.upsert(self.db, [ROW])
        self.assertIn("SZ-ABC12345", so.pending(self.db))
        so.mark(self.db, "SZ-ABC12345", "done")
        self.assertEqual(so.pending(self.db), "No open orders.")


if __name__ == "__main__":
    unittest.main()
