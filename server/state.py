"""Coordination des sauvegardes et des règles métier."""
from collections import Counter
from datetime import datetime, timedelta
from .catalog import PROGRAMS
from .database import default_state, RevisionConflict
from .plan import (SESSION_IDS, REFERENCE_SESSION, DIFFICULTY_LIMITS, valid_plans,
                   valid_schedules, is_code_list)

PROJECTS = {"PROJ-INFO-01", "PROJ-INFO-02"}


def valid_requests(value):
    if not isinstance(value, dict) or not set(value).issubset(PROJECTS):
        return False
    for request in value.values():
        try:
            if not isinstance(request, dict) or set(request) != {"sentAt", "deadline"}:
                return False
            sent = datetime.fromisoformat(request["sentAt"].replace("Z", "+00:00"))
            deadline = datetime.fromisoformat(request["deadline"].replace("Z", "+00:00"))
            if sent.tzinfo is None or deadline.tzinfo is None or deadline - sent != timedelta(days=14):
                return False
        except (AttributeError, TypeError, ValueError, OverflowError):
            return False
    return True


def valid_state(state):
    return (
        isinstance(state, dict) and isinstance(state.get("selectedField"), str)
        and state["selectedField"] in PROGRAMS and state.get("selectedProgramId") == PROGRAMS[state["selectedField"]]
        and state.get("selectedSession") in SESSION_IDS and isinstance(state.get("difficulty"), str)
        and state["difficulty"] in DIFFICULTY_LIMITS and type(state.get("sessionTotal")) is int
        and 1 <= state["sessionTotal"] <= 5 and type(state.get("includeSummer")) is bool
        and state.get("interest") in ("", "web", "donnees")
        and valid_plans(state.get("sessionPlans")) and valid_schedules(state.get("selectedSchedules"))
        and is_code_list(state.get("completedCourses")) and valid_requests(state.get("requestStatuses")))


class StateService:
    def __init__(self, database, plans):
        self.database = database
        self.plans = plans

    def get(self, profile_id):
        state, revision = self.database.get(profile_id)
        return {"state": state, "revision": revision}

    async def save(self, profile_id, data, migrate=False):
        def reject(status, reason):
            return status, {"reason": reason}
        if not isinstance(data, dict) or type(data.get("revision")) is not int or data["revision"] < 0 or not valid_state(data.get("state")):
            return reject(400, "Données du profil ou du plan invalides.")
        previous, revision = self.database.get(profile_id)
        if data["revision"] != revision:
            return reject(409, "Le plan a été modifié ailleurs. Rechargez la page.")
        state = data["state"]
        if migrate:
            if previous is not None or revision != 0:
                return reject(409, "Un profil existe déjà.")
            # Les anciens plans importés sont préservés même s'ils ne sont plus conformes.
            # Les règles sont appliquées aux modifications suivantes et à l'export.
        else:
            before = previous or default_state()
            if before["sessionPlans"][REFERENCE_SESSION] != state["sessionPlans"][REFERENCE_SESSION]:
                return reject(422, "La session de référence est fermée.")
            for session in SESSION_IDS:
                old, new = before["sessionPlans"][session], state["sessionPlans"][session]
                added = bool(Counter(new) - Counter(old))
                changed_schedule = any(before["selectedSchedules"].get(code) != state["selectedSchedules"].get(code)
                                       for code in new if code in old)
                if added or changed_schedule:
                    status, result = await self.plans.validate({
                        "programId": state["selectedProgramId"], "sessionId": session,
                        "sessionPlans": state["sessionPlans"], "completedCourses": state["completedCourses"],
                        "selectedSchedules": state["selectedSchedules"], "difficulty": state["difficulty"],
                        "mode": "add" if added else "check",
                    })
                    if status != 200:
                        return reject(status, result["reason"])
            # Un retrait ou un changement de profil peut rendre une autre session
            # non conforme : on le signale sans empêcher la correction du plan.
        try:
            revision = self.database.save(profile_id, state, revision)
        except RevisionConflict:
            return reject(409, "Le plan a été modifié ailleurs. Rechargez la page.")
        return 200, {"revision": revision}

    def reset(self, profile_id, data):
        if not isinstance(data, dict) or type(data.get("revision")) is not int:
            return 400, {"reason": "Révision manquante."}
        try:
            revision = self.database.save(profile_id, None, data["revision"])
        except RevisionConflict:
            return 409, {"reason": "Le plan a été modifié ailleurs. Rechargez la page."}
        return 200, {"revision": revision}
