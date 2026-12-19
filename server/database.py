"""Persistance SQLite des profils et de leurs données locales."""
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from .plan import SESSION_IDS

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "data" / "mon-cheminement.sqlite3"


def default_state():
    return {
        "selectedField": "informatique", "selectedProgramId": "117510",
        "selectedSession": SESSION_IDS[0], "difficulty": "balanced", "sessionTotal": 3,
        "includeSummer": False, "interest": "", "sessionPlans": {sid: [] for sid in SESSION_IDS},
        "selectedSchedules": {}, "completedCourses": [], "requestStatuses": {},
    }


SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY, revision INTEGER NOT NULL, has_state INTEGER NOT NULL,
    field TEXT NOT NULL, program_id TEXT NOT NULL, session_id TEXT NOT NULL,
    difficulty TEXT NOT NULL, session_total INTEGER NOT NULL, include_summer INTEGER NOT NULL,
    interest TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS planned_courses (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL, position INTEGER NOT NULL, code TEXT NOT NULL,
    PRIMARY KEY (profile_id, session_id, position)
);
CREATE TABLE IF NOT EXISTS completed_courses (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    position INTEGER NOT NULL, code TEXT NOT NULL, PRIMARY KEY (profile_id, position)
);
CREATE TABLE IF NOT EXISTS selected_schedules (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    code TEXT NOT NULL, schedule TEXT NOT NULL, PRIMARY KEY (profile_id, code)
);
CREATE TABLE IF NOT EXISTS project_requests (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    code TEXT NOT NULL, sent_at TEXT NOT NULL, deadline TEXT NOT NULL, PRIMARY KEY (profile_id, code)
);
"""


class RevisionConflict(Exception):
    pass


class Database:
    def __init__(self, path=None):
        self.path = Path(path or os.environ.get("DATABASE_PATH", DEFAULT_PATH))

    def connect(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.path, timeout=5)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.executescript(SCHEMA)
        return connection

    def get(self, profile_id):
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            profile = db.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
            if profile is None:
                return None, 0
            if not profile["has_state"]:
                return None, profile["revision"]
            state = {
                "selectedField": profile["field"], "selectedProgramId": profile["program_id"],
                "selectedSession": profile["session_id"], "difficulty": profile["difficulty"],
                "sessionTotal": profile["session_total"], "includeSummer": bool(profile["include_summer"]),
                "interest": profile["interest"], "sessionPlans": {sid: [] for sid in SESSION_IDS},
                "selectedSchedules": {}, "completedCourses": [], "requestStatuses": {},
            }
            for row in db.execute("SELECT session_id, code FROM planned_courses WHERE profile_id=? ORDER BY position", (profile_id,)):
                state["sessionPlans"][row["session_id"]].append(row["code"])
            state["completedCourses"] = [row["code"] for row in db.execute(
                "SELECT code FROM completed_courses WHERE profile_id=? ORDER BY position", (profile_id,))]
            state["selectedSchedules"] = {row["code"]: row["schedule"] for row in db.execute(
                "SELECT code, schedule FROM selected_schedules WHERE profile_id=?", (profile_id,))}
            state["requestStatuses"] = {row["code"]: {"sentAt": row["sent_at"], "deadline": row["deadline"]}
                for row in db.execute("SELECT code, sent_at, deadline FROM project_requests WHERE profile_id=?", (profile_id,))}
            return state, profile["revision"]

    def save(self, profile_id, state, expected_revision):
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT revision FROM profiles WHERE id=?", (profile_id,)).fetchone()
            current = row["revision"] if row else 0
            if current != expected_revision:
                raise RevisionConflict()
            revision = current + 1
            content = state if state is not None else default_state()
            db.execute("""INSERT INTO profiles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, has_state=excluded.has_state,
                field=excluded.field, program_id=excluded.program_id, session_id=excluded.session_id,
                difficulty=excluded.difficulty, session_total=excluded.session_total,
                include_summer=excluded.include_summer, interest=excluded.interest""",
                (profile_id, revision, int(state is not None), content["selectedField"], content["selectedProgramId"],
                 content["selectedSession"], content["difficulty"], content["sessionTotal"],
                 int(content["includeSummer"]), content["interest"]))
            # Toutes les tables sont mises à jour dans la même transaction.
            for table in ("planned_courses", "completed_courses", "selected_schedules", "project_requests"):
                db.execute(f"DELETE FROM {table} WHERE profile_id=?", (profile_id,))
            db.executemany("INSERT INTO planned_courses VALUES (?, ?, ?, ?)",
                [(profile_id, sid, i, code) for sid, codes in content["sessionPlans"].items() for i, code in enumerate(codes)])
            db.executemany("INSERT INTO completed_courses VALUES (?, ?, ?)",
                [(profile_id, i, code) for i, code in enumerate(content["completedCourses"])])
            db.executemany("INSERT INTO selected_schedules VALUES (?, ?, ?)",
                [(profile_id, code, schedule) for code, schedule in content["selectedSchedules"].items()])
            db.executemany("INSERT INTO project_requests VALUES (?, ?, ?, ?)",
                [(profile_id, code, req["sentAt"], req["deadline"]) for code, req in content["requestStatuses"].items()])
            return revision
