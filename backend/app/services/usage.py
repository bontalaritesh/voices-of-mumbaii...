from contextlib import closing
from pathlib import Path
import sqlite3
import time

class UsageStore:
    def __init__(self, path: Path):
        self.path = path

    def initialize(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS sarvam_usage (
                id INTEGER PRIMARY KEY, ts REAL NOT NULL, model TEXT NOT NULL,
                success INTEGER NOT NULL, seconds REAL NOT NULL, characters INTEGER NOT NULL,
                input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL,
                cost_inr REAL, error TEXT)""")

    def record(self, model, success, seconds=0, characters=0, input_tokens=0,
               output_tokens=0, cost=None, error=None):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""INSERT INTO sarvam_usage
                (ts,model,success,seconds,characters,input_tokens,output_tokens,cost_inr,error)
                VALUES (?,?,?,?,?,?,?,?,?)""",
                (time.time(), model, int(success), seconds, characters, input_tokens, output_tokens, cost, error))

    def summary(self):
        with closing(sqlite3.connect(self.path)) as db:
            rows = db.execute("""SELECT model, COUNT(*), SUM(1-success), SUM(seconds),
                SUM(characters), SUM(input_tokens), SUM(output_tokens), SUM(cost_inr),
                SUM(CASE WHEN success=1 AND cost_inr IS NULL THEN 1 ELSE 0 END)
                FROM sarvam_usage GROUP BY model""").fetchall()
            errors = db.execute("""SELECT ts, model, error FROM sarvam_usage
                WHERE error IS NOT NULL ORDER BY id DESC LIMIT 20""").fetchall()
        return {"models": {r[0]: dict(requests=r[1], errors=r[2], audio_seconds=r[3],
                  characters=r[4], input_tokens=r[5], output_tokens=r[6],
                  estimated_cost_inr=r[7] or 0, unpriced_requests=r[8]) for r in rows},
                "recent_errors": [{"time": r[0], "model": r[1], "error": r[2]} for r in errors]}
