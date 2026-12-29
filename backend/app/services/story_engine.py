from contextlib import closing
from pathlib import Path
import json
import re
import sqlite3
import unicodedata
from app.services.story_lines import translations

SHARED_STORY=Path(__file__).resolve().parents[3]/"shared"/"story.json"
STORY_PATH=SHARED_STORY if SHARED_STORY.exists() else Path(__file__).resolve().parents[1]/"data"/"story.json"
CHAPTERS=json.loads(STORY_PATH.read_text(encoding="utf-8"))

def contains_term(text: str, term: str) -> bool:
    term=unicodedata.normalize("NFKC",term).casefold()
    if term.isascii():
        return re.search(r"(?<![a-z0-9])"+re.escape(term)+r"(?![a-z0-9])",text) is not None
    return term in text

def accepts(step: dict, action: str, position: tuple[float,float],
            dog: tuple[float,float], transcript: str) -> tuple[bool,str]:
    import math
    if step["kind"]=="cinematic":
        return (action=="cinematic_finished","Finish the scene first.")
    if math.dist(position,step["at"])>1.65:
        return False,"Move closer to the marked objective."
    expected={"interact":"interact","speak":"speak","ride":"ride","dog":"dog","visit":"visit",
              "ride_arrival":"ride_arrived","listen":"listen"}
    if action!=expected[step["kind"]]:
        return False,"Follow the current objective."
    if step["kind"]=="speak":
        text=unicodedata.normalize("NFKC",transcript).casefold()
        if re.search(r"\b(don't|do not|never)\b|मत जाओ|வேண்டாம்",text):
            return False,"Your idea is welcome. Try telling us what you do want."
        if not all(any(contains_term(text,t) for t in group) for group in step.get("terms",[])):
            return False,"Your idea is welcome. Try adding the detail in the prompt."
    if step["id"]=="inland" and math.dist(position,dog)>2.5:
        return False,"Call Bruno close before continuing."
    return True,""

class StoryEngine:
    def __init__(self,path: Path):
        self.path=path

    def initialize(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS story_state (
                slot INTEGER PRIMARY KEY CHECK(slot=1), chapter INTEGER NOT NULL,
                step INTEGER NOT NULL, revision INTEGER NOT NULL)""")
            db.execute("INSERT OR IGNORE INTO story_state VALUES (1,0,0,0)")

    def describe(self, chapter: int, step: int, revision: int):
        finished=chapter>=len(CHAPTERS)
        objective=None if finished else {**CHAPTERS[chapter]["steps"][step],
            "translations":translations(CHAPTERS[chapter]["steps"][step]["id"])}
        return {"chapter":chapter+1 if not finished else len(CHAPTERS),
            "title":CHAPTERS[chapter]["title"] if not finished else "The Adventure Continues",
            "step_index":step,"revision":revision,"finished":finished,
            "completed_chapters":[c["title"] for c in CHAPTERS[:chapter]],
            "objective":objective}

    def load(self):
        with closing(sqlite3.connect(self.path)) as db:
            row=db.execute("SELECT chapter,step,revision FROM story_state WHERE slot=1").fetchone()
        return self.describe(*row)

    def advance(self, req):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            chapter,step,revision=db.execute("SELECT chapter,step,revision FROM story_state WHERE slot=1").fetchone()
            state=self.describe(chapter,step,revision)
            if req.revision!=revision or state["finished"]:
                return {"advanced":False,"message":"Story state changed. Refresh the objective.","state":state}
            objective=state["objective"]
            ok,message=accepts(objective,req.action,req.position,req.dog_position,req.transcript)
            if not ok:
                return {"advanced":False,"message":message,"state":state}
            step+=1
            completed=None
            if step==len(CHAPTERS[chapter]["steps"]):
                completed=CHAPTERS[chapter]["title"]
                chapter+=1; step=0
                db.execute("INSERT OR IGNORE INTO learning_events(event_id,kind,value) VALUES (?,?,?)",
                           ("story:"+str(chapter),"chapter",completed))
            revision+=1
            db.execute("UPDATE story_state SET chapter=?,step=?,revision=? WHERE slot=1",
                       (chapter,step,revision))
            return {"advanced":True,"message":objective["line"],"translations":translations(objective["id"]),"completed_chapter":completed,
                    "state":self.describe(chapter,step,revision)}
