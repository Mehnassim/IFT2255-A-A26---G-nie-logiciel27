"""Règles de planification, vérifiées sur le catalogue du serveur."""
import re
from .catalog import PROGRAM_IDS

SESSION_IDS = ["automne-2026", "hiver-2027", "ete-2027", "automne-2027", "hiver-2028"]
REFERENCE_SESSION = SESSION_IDS[0]
DIFFICULTY_LIMITS = {"light": 6, "balanced": 12, "intense": float("inf")}
MAX_SESSION_CREDITS = 18


def is_code(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Z0-9 -]{1,32}", value, re.I))


def is_code_list(value):
    return isinstance(value, list) and len(value) <= 500 and all(is_code(code) for code in value)


def valid_plans(value):
    return isinstance(value, dict) and set(value) == set(SESSION_IDS) and all(is_code_list(v) for v in value.values())


def valid_schedules(value):
    return isinstance(value, dict) and len(value) <= 2500 and all(
        is_code(k) and isinstance(v, str) and len(v) <= 100 for k, v in value.items())


def satisfies_rule(rule, eligible):
    def evaluate(rule):
        if not isinstance(rule, dict):
            return False
        if rule.get("type") == "course":
            return rule.get("id") in eligible
        items = rule.get("items")
        if not isinstance(items, list):
            return False
        if rule.get("type") == "any":
            return any(evaluate(item) for item in items)
        if rule.get("type") == "all":
            return all(evaluate(item) for item in items)
        return False

    return evaluate(rule)


def satisfies_prerequisites(course, eligible):
    return course.get("prereqsKnown") and (
        satisfies_rule(course["prerequisiteRule"], eligible) if course.get("prerequisiteRule")
        else all(code in eligible for code in course.get("prereqs", [])))


def satisfies_corequisites(course, eligible, plan):
    rule = course.get("corequisiteRule")
    return not rule or satisfies_rule(rule, eligible + plan)


def is_offered(course, session):
    season = {"automne": "autumn", "hiver": "winter", "ete": "summer"}[session.split("-")[0]]
    return (course.get("availableTerms") or {}).get(season) is not False


def schedule_slot(schedule):
    match = re.fullmatch(r"(\S+) (\d+):(\d+)-(\d+):(\d+)", schedule or "")
    if not match:
        return None
    day, h1, m1, h2, m2 = match.groups()
    if day not in ("Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim") or int(m1) >= 60 or int(m2) >= 60:
        return None
    start, end = int(h1) * 60 + int(m1), int(h2) * 60 + int(m2)
    return (day, start, end) if start < end <= 1440 else None


def schedules_overlap(first, second):
    a, b = schedule_slot(first), schedule_slot(second)
    return bool(a and b and a[0] == b[0] and a[1] < b[2] and b[1] < a[2])


class PlanService:
    def __init__(self, catalog_service):
        self.catalog_service = catalog_service

    def validate_input(self, data):
        return (isinstance(data, dict) and isinstance(data.get("programId"), str)
                and data["programId"] in PROGRAM_IDS and data.get("sessionId") in SESSION_IDS
                and data.get("mode") in ("add", "check") and isinstance(data.get("difficulty"), str)
                and data["difficulty"] in DIFFICULTY_LIMITS and valid_plans(data.get("sessionPlans"))
                and is_code_list(data.get("completedCourses")) and valid_schedules(data.get("selectedSchedules")))

    def eligible_courses(self, data, courses):
        eligible = list(data["completedCourses"])
        for session in SESSION_IDS[:SESSION_IDS.index(data["sessionId"])]:
            earlier = [code for code in data["sessionPlans"][session] if code in courses
                       and is_offered(courses[code], session) and satisfies_prerequisites(courses[code], eligible)]
            eligible.extend([code for code in earlier if satisfies_corequisites(courses[code], eligible, earlier)])
        return eligible

    async def validate(self, data):
        def reject(reason, status=422):
            return status, {"valid": False, "reason": reason}
        if not self.validate_input(data):
            return reject("Données du plan invalides.", 400)
        session, mode = data["sessionId"], data["mode"]
        plan = data["sessionPlans"][session]
        if mode == "add" and session == REFERENCE_SESSION:
            return reject("Choisissez une session future.")
        if not plan:
            return 200, {"valid": True}
        catalog = await self.catalog_service.get_catalog(data["programId"])
        course_map = {course["code"]: course for course in catalog["courses"]}
        if any(code not in course_map for code in plan):
            return reject("Cours hors du programme.")
        other_codes = set(data["completedCourses"]) | {code for sid in SESSION_IDS if sid != session for code in data["sessionPlans"][sid]}
        if len(set(plan)) != len(plan) or any(code in other_codes for code in plan):
            return reject("Déjà pris ou réussi.")
        courses = [course_map[code] for code in plan]
        if any(not is_offered(course, session) for course in courses):
            return reject("Cours absent de cette session.")
        eligible = self.eligible_courses(data, course_map)
        if any(not course.get("prereqsKnown") for course in courses):
            return reject("Préalables non disponibles.")
        if any(not satisfies_prerequisites(course, eligible) for course in courses):
            return reject("Préalable manquant.")
        for course in courses:
            if not satisfies_corequisites(course, eligible, plan):
                return reject(f"Concomitant manquant pour {course['code']}.")
        if sum(course["credits"] for course in courses) > MAX_SESSION_CREDITS:
            return reject("Le plafond de 18 crédits est dépassé.")
        if mode == "add" and len(courses) * 3 > DIFFICULTY_LIMITS[data["difficulty"]]:
            return reject("Limite de charge de cette session atteinte.")
        schedules = [data["selectedSchedules"].get(course["code"], course["schedules"][0]) for course in courses]
        if any(schedule not in course["schedules"] for course, schedule in zip(courses, schedules)):
            return reject("Horaire non autorisé pour ce cours.")
        if any(schedules_overlap(a, b) for i, a in enumerate(schedules) for b in schedules[i + 1:]):
            return reject("Conflit d'horaire.")
        return 200, {"valid": True}
