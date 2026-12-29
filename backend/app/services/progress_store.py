from contextlib import closing
import json
import sqlite3
from pathlib import Path

from app.models.progress import Progress

class ProgressStore:
    """Single local demo save. Separate player accounts are a later milestone."""

    def __init__(self, path: Path):
        self.path = path

    def initialize(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS progress (
                slot INTEGER PRIMARY KEY CHECK (slot = 1),
                data TEXT NOT NULL
            )""")

    def ready(self) -> bool:
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("SELECT slot FROM progress LIMIT 1").fetchall()
        return True

    def load(self) -> Progress | None:
        with closing(sqlite3.connect(self.path)) as db, db:
            row = db.execute("SELECT data FROM progress WHERE slot = 1").fetchone()
        return Progress.model_validate_json(row[0]) if row else None

    def save(self, progress: Progress) -> None:
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT OR REPLACE INTO progress (slot, data) VALUES (1, ?)",
                       (json.dumps(progress.model_dump()),))

