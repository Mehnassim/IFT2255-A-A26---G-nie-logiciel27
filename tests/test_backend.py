"""Phase 3 — Tests HTTP et SQLite sans accès à Planifium."""
import asyncio
import sqlite3
import tempfile
import unittest
from pathlib import Path

import httpx

from server.catalog import CatalogService, get_required_course_codes
from server.database import Database, default_state
from server.main import create_app
from server.plan import SESSION_IDS
from tests.fixture_server import fixture_fetch


def course(code, prereqs=None, schedule="Lun 08:00-11:00", credits=3, available=None):
    return {"code": code, "name": code, "credits": credits, "prereqsKnown": True,
            "prereqs": prereqs or [], "schedules": [schedule], "availableTerms": available}


class FakeCatalog:
    def __init__(self):
        self.offline = False
        self.courses = [
            course("IFT1015"), course("IFT1025", ["IFT1015"], "Mar 08:00-11:00"),
            course("IFT1005", schedule="Lun 10:00-12:00"), course("IFT2255", available={"winter": False}),
            course("IFT9999", credits=19),
        ]

    async def get_catalog(self, program_id):
        if self.offline:
            raise OSError("Panne simulée")
        return {"programId": program_id, "courses": self.courses, "relatedCourses": self.courses, "partial": False}


def input_plan(codes, **overrides):
    session = "hiver-2027"
    return {"programId": "117510", "sessionId": session, "mode": "add", "difficulty": "intense",
            "sessionPlans": {sid: codes if sid == session else [] for sid in SESSION_IDS},
            "selectedSchedules": {}, "completedCourses": [], **overrides}


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "test.sqlite3"
        self.db = Database(self.path)
        self.catalog = FakeCatalog()
        self.app = create_app(self.catalog, self.db)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)

    async def test_catalog_and_frontend(self):
        response = await self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("planning-rules.js", response.text)
        response = await self.client.get("/api/programs/117510/catalog")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["courses"]), 5)
        self.assertEqual((await self.client.get("/api/programs/inconnu/catalog")).status_code, 404)
        self.assertEqual((await self.client.get("/server/main.py")).status_code, 404)

    async def test_validation_nominal_and_prerequisites(self):
        response = await self.client.post("/api/plans/validate", json=input_plan(["IFT1025"], completedCourses=["IFT1015"]))
        self.assertEqual(response.json(), {"valid": True})
        response = await self.client.post("/api/plans/validate", json=input_plan(["IFT1025"]))
        self.assertEqual(response.status_code, 422)
        self.assertIn("Préalable", response.json()["reason"])

    async def test_ift2015_requires_both_prior_courses(self):
        self.catalog.courses = (await CatalogService(fetch=fixture_fetch).get_catalog("117510"))["courses"]
        for completed, expected in [([], 422), (["IFT1065"], 422), (["IFT1025"], 422),
                                    (["IFT1025", "IFT1065"], 200)]:
            with self.subTest(completed=completed):
                data = input_plan(["IFT2015"], completedCourses=completed)
                response = await self.client.post("/api/plans/validate", json=data)
                self.assertEqual(response.status_code, expected, response.json())

        # La sauvegarde directe doit aussi refuser deux préalables simultanés.
        await self.client.get("/api/state")
        state = default_state()
        state["completedCourses"] = ["IFT1015"]
        state["sessionPlans"]["hiver-2027"] = ["IFT1025", "IFT1065", "IFT2015"]
        response = await self.client.put("/api/state", json={"state": state, "revision": 0})
        self.assertEqual(response.status_code, 422)
        self.assertIn("Préalable", response.json()["reason"])
        self.assertIsNone((await self.client.get("/api/state")).json()["state"])

    async def test_ift2125_corequisites(self):
        self.catalog.courses = (await CatalogService(fetch=fixture_fetch).get_catalog("117510"))["courses"]
        for completed, current, expected in [
            ([], ["IFT1015", "IFT1215", "IFT1575", "IFT2125"], 422),
            (["MAT1978"], ["IFT2125"], 422),
            (["IFT2015"], ["IFT2125"], 422),
            (["IFT2015", "MAT1720"], ["IFT2125"], 200),
            (["IFT1025", "IFT1065"], ["IFT2125", "IFT2015", "MAT1978"], 200),
            (["IFT2015"], ["MAT1720", "IFT2125"], 200),
        ]:
            with self.subTest(completed=completed, current=current):
                data = input_plan(current, completedCourses=completed)
                response = await self.client.post("/api/plans/validate", json=data)
                self.assertEqual(response.status_code, expected, response.json())
                if expected == 422:
                    self.assertIn("Concomitant", response.json()["reason"])

        data = input_plan(["IFT2125"], mode="check", completedCourses=["IFT1025", "IFT1065"])
        data["sessionPlans"]["automne-2027"] = ["IFT2015", "MAT1978"]
        self.assertEqual((await self.client.post("/api/plans/validate", json=data)).status_code, 422)
        data["sessionPlans"]["hiver-2027"], data["sessionPlans"]["automne-2027"] = ["IFT2015", "MAT1978"], ["IFT2125"]
        data["sessionId"] = "automne-2027"
        self.assertEqual((await self.client.post("/api/plans/validate", json=data)).status_code, 200)

    async def test_ift2125_direct_save_rejected(self):
        self.catalog.courses = (await CatalogService(fetch=fixture_fetch).get_catalog("117510"))["courses"]
        await self.client.get("/api/state")
        state = default_state()
        state["sessionPlans"]["hiver-2027"] = ["IFT2125"]
        response = await self.client.put("/api/state", json={"state": state, "revision": 0})
        self.assertEqual(response.status_code, 422)
        self.assertIn("IFT2125", response.json()["reason"])
        self.assertIsNone((await self.client.get("/api/state")).json()["state"])

    async def test_validation_conflicts_and_forged_schedule(self):
        for plan, reason in [
            (input_plan(["IFT1015"], selectedSchedules={"IFT1015": "Ven 15:00-18:00"}), "Horaire non autorisé"),
            (input_plan(["IFT1015", "IFT1005"]), "Conflit"),
        ]:
            response = await self.client.post("/api/plans/validate", json=plan)
            self.assertEqual(response.status_code, 422)
            self.assertIn(reason, response.json()["reason"])

    async def test_validation_limits(self):
        for codes, reason in [(["IFT1015", "IFT1015"], "Déjà pris"),
                              (["IFT9999"], "18 crédits"), (["IFT2255"], "absent"), (["IFT7777"], "hors du programme")]:
            response = await self.client.post("/api/plans/validate", json=input_plan(codes))
            self.assertEqual(response.status_code, 422)
            self.assertIn(reason, response.json()["reason"])

    async def test_invalid_request_and_upstream_failure(self):
        self.assertEqual((await self.client.post("/api/plans/validate", json={})).status_code, 400)
        malformed = await self.client.post("/api/plans/validate", content="{", headers={"Content-Type": "application/json"})
        self.assertEqual(malformed.status_code, 400)
        self.catalog.offline = True
        self.assertEqual((await self.client.get("/api/programs/117510/catalog")).status_code, 503)
        self.assertEqual((await self.client.post("/api/plans/validate", json=input_plan(["IFT1015"]))).status_code, 503)

    async def test_persistence_restart_isolation_and_reset(self):
        self.assertEqual((await self.client.get("/api/state")).json(), {"state": None, "revision": 0})
        state = default_state()
        state["selectedSession"] = "hiver-2027"
        state["sessionPlans"]["hiver-2027"] = ["IFT1015"]
        state["interest"] = "web"
        state["requestStatuses"] = {"PROJ-INFO-01": {"sentAt": "2026-11-12T17:00:00Z", "deadline": "2026-11-26T17:00:00Z"}}
        response = await self.client.put("/api/state", json={"state": state, "revision": 0})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["revision"], 1)
        # Nouvelle connexion et nouvelle instance FastAPI (même fichier SQLite).
        restarted = create_app(self.catalog, Database(self.path))
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restarted), base_url="http://test", cookies=self.client.cookies) as other:
            self.assertEqual((await other.get("/api/state")).json(), {"state": state, "revision": 1})
            response = await other.request("DELETE", "/api/state", json={"revision": 1})
            self.assertEqual(response.status_code, 200)
            self.assertEqual((await other.get("/api/state")).json(), {"state": None, "revision": 2})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restarted), base_url="http://test") as unrelated:
            self.assertEqual((await unrelated.get("/api/state")).json(), {"state": None, "revision": 0})

    async def test_invalid_add_does_not_write_and_concurrent_revision(self):
        await self.client.get("/api/state")
        state = default_state()
        state["selectedSession"] = "hiver-2027"
        state["sessionPlans"]["hiver-2027"] = ["IFT1025"]
        response = await self.client.put("/api/state", json={"state": state, "revision": 0})
        self.assertEqual(response.status_code, 422)
        self.assertIsNone((await self.client.get("/api/state")).json()["state"])
        state["sessionPlans"]["hiver-2027"] = ["IFT1015"]
        self.assertEqual((await self.client.put("/api/state", json={"state": state, "revision": 0})).status_code, 200)
        self.assertEqual((await self.client.put("/api/state", json={"state": state, "revision": 0})).status_code, 409)
        state["sessionPlans"]["hiver-2027"] = ["IFT1015", "IFT1015"]
        self.assertEqual((await self.client.put("/api/state", json={"state": state, "revision": 1})).status_code, 422)
        state["sessionPlans"]["hiver-2027"] = []
        self.assertEqual((await self.client.put("/api/state", json={"state": state, "revision": 1})).status_code, 200)
        self.assertEqual((await self.client.get("/api/state")).json()["state"]["sessionPlans"]["hiver-2027"], [])

    async def test_migration_only_once_and_closed_session(self):
        await self.client.get("/api/state")
        state = default_state()
        state["sessionPlans"]["automne-2026"] = ["IFT1015"]
        self.assertEqual((await self.client.post("/api/state/import", json={"state": state, "revision": 0})).status_code, 200)
        self.assertEqual((await self.client.post("/api/state/import", json={"state": state, "revision": 1})).status_code, 409)
        state["sessionPlans"]["automne-2026"] = []
        self.assertEqual((await self.client.put("/api/state", json={"state": state, "revision": 1})).status_code, 422)

    async def test_failed_database_write(self):
        await self.client.get("/api/state")
        state = default_state()
        def failed_save(*args):
            raise sqlite3.OperationalError("panne simulée")
        self.db.save = failed_save
        response = await self.client.put("/api/state", json={"state": state, "revision": 0})
        self.assertEqual(response.status_code, 503)
        self.assertIsNone((await self.client.get("/api/state")).json()["state"])


class CatalogTests(unittest.IsolatedAsyncioTestCase):
    async def test_cache_and_simultaneous_requests(self):
        requests, clock = 0, 0

        async def fetch(path, params):
            nonlocal requests
            requests += 1
            return await fixture_fetch(path, params)

        service = CatalogService(fetch=fetch, now=lambda: clock, cache_seconds=100)
        first, second = await asyncio.gather(service.get_catalog("117510"), service.get_catalog("117510"))
        self.assertIs(first, second)
        count = requests
        await service.get_catalog("117510")
        self.assertEqual(requests, count)
        clock = 101
        await service.get_catalog("117510")
        self.assertEqual(requests, 2 * count)

    async def test_required_course_objects_and_alternatives(self):
        program = {"paths": [{"segments": ["commun", "a"]}, {"segments": ["commun", "b"]}],
                   "segments": [{"id": "commun", "blocs": [{"type": "Obligatoire", "courses": [{"id": "IFT1015"}, "IFT1065"]}]},
                                {"id": "a", "blocs": [{"type": "Obligatoire", "courses": ["IFT3275"]}]}]}
        self.assertEqual(get_required_course_codes(program), {"IFT1015", "IFT1065"})
        catalog = await CatalogService(fetch=fixture_fetch).get_catalog("117510")
        self.assertNotIn("IFT1016", [course["code"] for course in catalog["courses"]])
        self.assertIn("IFT1016", [course["code"] for course in catalog["relatedCourses"]])
