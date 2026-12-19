"""Adaptation et mise en cache des données Planifium."""
import asyncio
import json
import math
import re
import time
from pathlib import Path

import httpx

PROGRAMS = {"informatique": "117510", "mathematiques": "119010", "chimie": "106010"}
PROGRAM_IDS = set(PROGRAMS.values())
API_BASE_URL = "https://planifium-api.onrender.com/api/v1"
UNKNOWN_SCHEDULE = "Horaire non disponible"
DEMO_SCHEDULES = json.loads(Path(__file__).with_name("demo_schedules.json").read_text(encoding="utf-8"))


def course_code(value):
    return value if isinstance(value, str) else value.get("id") if isinstance(value, dict) else None


def get_required_course_codes(program):
    if not isinstance(program, dict):
        return set()
    def array(value):
        return value if isinstance(value, list) else []
    segments = {segment["id"]: segment for segment in array(program.get("segments"))
                if isinstance(segment, dict) and isinstance(segment.get("id"), str)}
    paths = array(program.get("paths"))
    if paths:
        groups = [{item for item in array(path.get("segments")) if isinstance(item, str)}
                  for path in paths if isinstance(path, dict)]
        common = set.intersection(*groups) if groups else set()
    else:
        common = set(segments) if len(segments) == 1 else set()
    return {code for segment_id in common
            for bloc in array(segments.get(segment_id, {}).get("blocs"))
            if isinstance(bloc, dict) and bloc.get("type") == "Obligatoire"
            for item in array(bloc.get("courses")) if isinstance(code := course_code(item), str)}


async def fetch_json(path, params=None):
    async with httpx.AsyncClient(timeout=12.0) as client:
        response = await client.get(API_BASE_URL + path, params=params)
        response.raise_for_status()
        return response.json()


class CatalogService:
    def __init__(self, fetch=fetch_json, cache_seconds=300, now=time.monotonic, schedules=None):
        self.fetch = fetch
        self.cache_seconds = cache_seconds
        self.now = now
        self.schedules = DEMO_SCHEDULES if schedules is None else schedules
        self.cache = {}
        self.pending = {}

    async def get_catalog(self, program_id):
        if program_id not in PROGRAM_IDS:
            raise ValueError("Programme inconnu.")
        cached = self.cache.get(program_id)
        if cached and cached[0] > self.now():
            return cached[1]
        if program_id not in self.pending:
            self.pending[program_id] = asyncio.create_task(self._load_and_cache(program_id))
        return await asyncio.shield(self.pending[program_id])

    async def _load_and_cache(self, program_id):
        try:
            catalog = await self.load_catalog(program_id)
            self.cache[program_id] = (self.now() + self.cache_seconds, catalog)
            return catalog
        finally:
            self.pending.pop(program_id, None)

    async def fetch_courses(self, codes):
        async def batch(ids):
            try:
                data = await self.fetch("/courses", {"courses_sigle": ",".join(ids), "response_level": "full"})
                return {item["id"]: item for item in data
                        if isinstance(item, dict) and item.get("id") in ids} if isinstance(data, list) else {}
            except (httpx.HTTPError, OSError, ValueError):
                return {}

        results = await asyncio.gather(*(batch(codes[i:i + 30]) for i in range(0, len(codes), 30)))
        return {code: course for result in results for code, course in result.items()}

    async def load_catalog(self, program_id):
        program = await self.fetch(f"/programs/{program_id}", {"include_courses_detail": "true"})
        required = get_required_course_codes(program)
        entries = program.get("courses")
        if not isinstance(entries, list):
            raise ValueError("Réponse Planifium invalide.")
        ids = list(dict.fromkeys(code for item in entries
                                 if isinstance(code := course_code(item), str) and code))
        if not ids:
            raise ValueError("Le programme ne contient aucun cours.")
        all_courses = await self.fetch_courses(ids)
        for item in entries:
            if isinstance(item, dict) and isinstance(item.get("id"), str):
                all_courses.setdefault(item["id"], item)
        if not all_courses:
            raise ValueError("L'API n'a retourné aucun cours.")
        attempted = set(all_courses)
        while True:
            pending = sorted({code for course in all_courses.values()
                              for code in (course.get("prerequisite_courses") or [])
                              if isinstance(code, str) and code not in attempted})
            if not pending:
                break
            attempted.update(pending)
            all_courses.update(await self.fetch_courses(pending))
        mapped = {}
        for code, course in all_courses.items():
            try:
                credits = float(course["credits"])
            except (KeyError, TypeError, ValueError):
                continue
            if not re.fullmatch(r"[A-Z0-9 -]{1,32}", code, re.I) or not isinstance(course.get("name"), str) or not math.isfinite(credits) or credits < 0:
                continue
            requirements = course.get("requirements")
            if not isinstance(requirements, dict):
                requirements = {}
            prereqs = course.get("prerequisite_courses")
            mapped[code] = {
                "code": code, "name": course["name"], "credits": credits, "required": code in required,
                "prerequisiteRule": requirements.get("prerequisites"),
                "prereqsKnown": isinstance(prereqs, list) or requirements.get("status") == "none",
                "prereqs": [p for p in prereqs if isinstance(p, str) and re.fullmatch(r"[A-Z0-9 -]{1,32}", p, re.I)] if isinstance(prereqs, list) else [],
                "schedules": self.schedules.get(code, [UNKNOWN_SCHEDULE]),
                "availableTerms": course.get("available_terms") if isinstance(course.get("available_terms"), dict) else None,
            }
        courses = sorted((mapped[code] for code in ids if code in mapped), key=lambda c: not c["required"])
        if not courses:
            raise ValueError("Aucun cours valide.")
        return {
            "programId": program_id, "name": program.get("name"), "courses": courses,
            "relatedCourses": list(mapped.values()),
            "partial": len(courses) < len(ids) or any(not c["prereqsKnown"] for c in courses),
        }
