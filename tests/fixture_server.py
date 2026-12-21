"""Catalogue Planifium déterministe, réservé aux tests."""
import json
from pathlib import Path
from server.catalog import CatalogService, DEMO_SCHEDULES
from server.database import Database
from server.main import create_app

FIXTURES = json.loads(Path(__file__).with_name("phase2-fixtures.json").read_text(encoding="utf-8"))


async def fixture_fetch(path, params=None):
    if path.startswith("/programs/"):
        program = path.rsplit("/", 1)[-1]
        return {"id": program, "courses": FIXTURES["programmes"][program],
                **(FIXTURES["structureInformatique"] if program == "117510" else {})}
    courses = []
    for code in params["courses_sigle"].split(","):
        if code not in FIXTURES["cours"]:
            continue
        course = {"id": code, "name": FIXTURES["cours"][code], "credits": 3, "prerequisite_courses": []}
        if code == "IFT1065":
            course["prerequisite_courses"] = ["201-103-77", "201-105-77"]
            course["requirements"] = {"prerequisites": {"type": "all",
                "items": [{"type": "course", "id": c} for c in course["prerequisite_courses"]]}}
        if code == "IFT2255":
            course["available_terms"] = {"winter": False, "autumn": True}
        if code == "IFT1025":
            course["prerequisite_courses"] = ["IFT1015", "IFT1016"]
            course["requirements"] = {"prerequisites": {"type": "any",
                "items": [{"type": "course", "id": c} for c in course["prerequisite_courses"]]}}
        courses.append(course)
    return courses


def fixture_app(database_path):
    database = Database(database_path)
    normal = create_app(CatalogService(fetch=fixture_fetch, now=lambda: 0), database)
    conflict = create_app(CatalogService(fetch=fixture_fetch, now=lambda: 0,
                          schedules={**DEMO_SCHEDULES, **FIXTURES["conflit"]}), database)

    async def dispatch(scope, receive, send):
        headers = dict(scope.get("headers", []))
        selected = conflict if headers.get(b"x-test-catalog") == b"conflict" else normal
        await selected(scope, receive, send)
    return dispatch
