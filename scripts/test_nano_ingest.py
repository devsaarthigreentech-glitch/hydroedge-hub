#!/usr/bin/env python3
"""Offline test of t:cfg writeback handling: the real ingest SQL on in-memory
SQLite, no Postgres or MQTT needed.

    python scripts/test_nano_ingest.py
"""
import os
import re
import sqlite3
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import nano_ingest  # noqa: E402

DEV = "dev-1"


class Cursor:
    """sqlite cursor taking psycopg2 spelling."""

    def __init__(self, conn):
        self.c = conn.cursor()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.c.close()

    def execute(self, sql, params=()):
        params = [str(p) if hasattr(p, "isoformat") else p for p in params]
        self.c.execute(sql.replace("%s", "?").replace("now()", "CURRENT_TIMESTAMP"), params)

    def fetchall(self):
        return self.c.fetchall()

    @property
    def rowcount(self):
        return self.c.rowcount


class WritebackTest(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.addCleanup(self.conn.close)
        self.conn.executescript("""
            CREATE TABLE nano_param_values (device_id, pid, value_text, value_num, res,
                source, ts, ts_utc, updated_at, PRIMARY KEY (device_id, pid));
            CREATE TABLE nano_commands (id INTEGER PRIMARY KEY, device_id, verb, pid,
                value_text, status, result_reason, reply_text, sent_at, resolved_at);
        """)
        self.db = nano_ingest.DB.__new__(nano_ingest.DB)
        self.db.conn = self.conn
        self.db._cur = lambda: Cursor(self.conn)

    def cfg(self, pid, val, res, ts=1700000000):
        frame = {"v": 2, "t": "cfg", "ts": ts, "id": pid, "val": val, "res": res}
        self.assertEqual(nano_ingest.classify("tel", frame), "writeback")
        return self.db.ingest_writeback(DEV, frame)

    def command(self, verb, pid, val):
        return self.conn.execute(
            "INSERT INTO nano_commands (device_id, verb, pid, value_text, status, sent_at) "
            "VALUES (?,?,?,?,'sent',CURRENT_TIMESTAMP)", (DEV, verb, pid, val)).lastrowid

    def closed(self, cmd_id):
        return self.conn.execute("SELECT status, result_reason, reply_text FROM nano_commands "
                                 "WHERE id=?", (cmd_id,)).fetchone()

    def stored(self, pid):
        return self.conn.execute("SELECT value_text, value_num, res, ts FROM nano_param_values "
                                 "WHERE device_id=? AND pid=?", (DEV, pid)).fetchone()

    def test_refusal_keeps_last_good_value_and_closes_command(self):
        self.cfg("P-802", 8, "ok", ts=100)
        cmd = self.command("set", "P-802", "99")
        self.assertEqual(self.cfg("P-802", "99", "above P-803", ts=200),
                         ("P-802", "above P-803", 1))
        self.assertEqual(self.stored("P-802"), ("8", 8, "ok", 100))
        self.assertEqual(self.closed(cmd), ("nack", "above P-803", None))

    def test_first_ever_refusal_stores_nothing(self):
        cmd = self.command("set", "P-802", "99")
        self.cfg("P-802", "99", "out of range")
        self.cfg("?", "", "bad json")
        self.assertIsNone(self.stored("P-802"))
        self.assertIsNone(self.stored("?"))
        self.assertEqual(self.closed(cmd)[0], "nack")

    def test_ok_stores_value_and_closes_set(self):
        cmd = self.command("set", "P-802", "8.0")
        self.cfg("P-802", 8, "ok")
        self.assertEqual(self.stored("P-802")[:3], ("8", 8, "ok"))
        self.assertEqual(self.closed(cmd), ("ok", None, "8"))

    def test_row_overwritten_by_old_ingest_heals_on_next_report(self):
        self.conn.execute("INSERT INTO nano_param_values (device_id, pid, value_text, res) "
                          "VALUES (?,'P-802','99','out of range')", (DEV,))
        self.cfg("P-802", 8, "ok")
        self.assertEqual(self.stored("P-802")[:3], ("8", 8, "ok"))


class ReadersTest(unittest.TestCase):
    def test_every_app_read_skips_refused_rows(self):
        """Rows an older ingest overwrote (res <> 'ok') must read as unknown."""
        src = os.path.join(HERE, "..", "src")
        seen = 0
        for root, _, files in os.walk(src):
            for name in files:
                if not name.endswith((".ts", ".tsx")):
                    continue
                with open(os.path.join(root, name), encoding="utf-8") as f:
                    text = f.read()
                for m in re.finditer(r"(?:FROM|JOIN) nano_param_values\b[^`]*", text):
                    seen += 1
                    self.assertRegex(m.group(0), r"COALESCE\((\w+\.)?res, 'ok'\) = 'ok'", name)
        self.assertGreater(seen, 0)


if __name__ == "__main__":
    unittest.main()
