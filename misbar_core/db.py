"""SQLite storage for MISBAR (schema, connection, security helpers)."""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import threading
from datetime import datetime, timezone

DB_PATH = os.environ.get("MISBAR_DB", os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "misbar.db"))
LOCK = threading.RLock()

SCHEMA = """
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, phone TEXT,
  role TEXT NOT NULL CHECK(role IN ('admin','etma','manager','engineer','auditor')),
  facility_id INTEGER, pw_hash TEXT NOT NULL, salt TEXT NOT NULL, active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS facilities(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE, name TEXT NOT NULL, cr_number TEXT NOT NULL,
  env_license TEXT, city TEXT NOT NULL, ftype TEXT NOT NULL, regulator TEXT NOT NULL,
  address TEXT, lat REAL, lon REAL, status TEXT NOT NULL DEFAULT 'pending',
  agreement_at TEXT, created_at TEXT NOT NULL, approved_by INTEGER, approved_at TEXT, reject_reason TEXT);
CREATE TABLE IF NOT EXISTS contacts(
  id INTEGER PRIMARY KEY, facility_id INTEGER NOT NULL, name TEXT, role TEXT, phone TEXT, email TEXT, on_call INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS units(
  id INTEGER PRIMARY KEY, facility_id INTEGER NOT NULL, code TEXT, name TEXT NOT NULL,
  utype TEXT NOT NULL, carbon_lb REAL, change_days REAL, last_change TEXT);
CREATE TABLE IF NOT EXISTS sensors(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, facility_id INTEGER NOT NULL, unit_id INTEGER,
  key_hash TEXT NOT NULL, key_last4 TEXT, dilution REAL DEFAULT 200, status TEXT DEFAULT 'active',
  last_seen TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS readings(
  id INTEGER PRIMARY KEY, sensor_id INTEGER NOT NULL, ts TEXT NOT NULL,
  b0 REAL, b1 REAL, t0 REAL, t1 REAL, zero_p1 REAL, noise_ratio REAL, flow REAL, temp REAL, rh REAL,
  status TEXT, qc_reason TEXT, dB REAL, tol_removal REAL, ci REAL, benz_rem24 REAL, run INTEGER,
  ai_p REAL, ai_rul REAL, z REAL, over_permit INTEGER, voc_mg REAL);
CREATE INDEX IF NOT EXISTS ix_read ON readings(sensor_id, ts);
CREATE TABLE IF NOT EXISTS sensor_state(
  sensor_id INTEGER PRIMARY KEY, run INTEGER DEFAULT 0, bypass_run INTEGER DEFAULT 0, invalid_run INTEGER DEFAULT 0,
  last_zero REAL DEFAULT 0, maintenance INTEGER DEFAULT 0, last_status TEXT DEFAULT 'green',
  cycles_since_ai INTEGER DEFAULT 0, ai_p REAL DEFAULT 0, ai_rul REAL DEFAULT 96, cum_t REAL DEFAULT 0,
  last_change TEXT, yellow_open INTEGER DEFAULT 0, gap_notified INTEGER DEFAULT 0, last_ts TEXT,
  last_hour TEXT, hour_status TEXT DEFAULT 'green', yn TEXT, anomalies TEXT, ai_reason TEXT);
CREATE TABLE IF NOT EXISTS hours(
  id INTEGER PRIMARY KEY, sensor_id INTEGER NOT NULL, ts TEXT NOT NULL, hint TEXT, status TEXT,
  z REAL, rem_b REAL, rem_t REAL, voc_mg REAL, valid INTEGER, n INTEGER, b0 REAL, b1 REAL, t0 REAL, t1 REAL,
  totals_pass INTEGER, yn_left REAL, anomaly TEXT, reason TEXT);
CREATE INDEX IF NOT EXISTS ix_hours ON hours(sensor_id, ts);
CREATE TABLE IF NOT EXISTS cases(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE, facility_id INTEGER, sensor_id INTEGER, level TEXT,
  status TEXT, opened_ts TEXT, ack_ts TEXT, ack_by INTEGER, action_ts TEXT, action_note TEXT,
  verified_ts TEXT, closed_ts TEXT, closed_by INTEGER, esc_manager INTEGER DEFAULT 0,
  esc_regulator INTEGER DEFAULT 0, green_run INTEGER DEFAULT 0, peak_dB REAL DEFAULT 0, summary TEXT);
CREATE TABLE IF NOT EXISTS case_events(id INTEGER PRIMARY KEY, case_id INTEGER, ts TEXT, actor TEXT, event TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS maintenance(
  id INTEGER PRIMARY KEY, sensor_id INTEGER, unit_id INTEGER, start_ts TEXT, end_ts TEXT,
  carbon_lb REAL, note TEXT, user_id INTEGER);
CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY, facility_id INTEGER, audience TEXT, ts TEXT, level TEXT, text TEXT, case_id INTEGER, read_by TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS outbox(id INTEGER PRIMARY KEY, ts TEXT, channel TEXT, recipient TEXT, text TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts TEXT, user_id INTEGER, action TEXT, detail TEXT);
"""

_conn = None


def conn() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        _conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        _conn.row_factory = sqlite3.Row
        _conn.executescript(SCHEMA)
    return _conn


def q(sql, args=(), one=False):
    with LOCK:
        cur = conn().execute(sql, args)
        rows = cur.fetchall()
    rows = [dict(r) for r in rows]
    return (rows[0] if rows else None) if one else rows


def x(sql, args=()):
    with LOCK:
        c = conn()
        cur = c.execute(sql, args)
        c.commit()
        return cur.lastrowid


def now_iso():
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


# ---------- security helpers ----------
def hash_pw(pw: str, salt: str | None = None):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex()
    return h, salt


def check_pw(pw, h, salt):
    return hmac.compare_digest(hash_pw(pw, salt)[0], h)


def sha(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()


def audit(user_id, action, detail=""):
    x("INSERT INTO audit(ts,user_id,action,detail) VALUES(?,?,?,?)", (now_iso(), user_id, action, detail))
