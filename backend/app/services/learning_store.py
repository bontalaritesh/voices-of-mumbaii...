from contextlib import closing
import sqlite3
from pathlib import Path
from app.services.learning import PHRASES
from app.models.learning import LearningStats

class LearningStore:
    def __init__(self, path: Path):
        self.path=path

    def initialize(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS learning_events (
                event_id TEXT NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL,
                PRIMARY KEY(event_id, kind))""")

    def record(self, event_id: str, events: dict[str,str]):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executemany("INSERT OR IGNORE INTO learning_events(event_id,kind,value) VALUES (?,?,?)",
                           [(event_id,k,v) for k,v in events.items()])

    def stats(self) -> LearningStats:
        with closing(sqlite3.connect(self.path)) as db:
            rows=db.execute("SELECT kind,value FROM learning_events").fetchall()
        counts={kind:sum(k==kind for k,_ in rows)
                for kind in ("conversation","practice","intention")}
        words=sorted({PHRASES[v].word_hi for k,v in rows
                      if k=="word" and v in PHRASES and PHRASES[v].word_hi})
        chapters=sorted({v for k,v in rows if k=="chapter" and v!="market_intro"})
        difficulty=("independent" if counts["intention"]>=12 and counts["practice"]>=5 else
                    "steady" if counts["intention"]>=5 and counts["practice"]>=2 else "guided")
        return LearningStats(conversations_completed=counts["conversation"],
            new_words_encountered=words,practice_attempts=counts["practice"],
            communicated_intentions=counts["intention"],chapters_completed=chapters,difficulty=difficulty)
