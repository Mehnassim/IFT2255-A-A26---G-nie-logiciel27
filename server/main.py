"""API FastAPI et service du frontend sur la même adresse."""
import json
import logging
import os
import re
import secrets
import sqlite3
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse

from .catalog import CatalogService, PROGRAM_IDS
from .database import Database
from .plan import PlanService
from .state import StateService

WEB_ROOT = Path(__file__).resolve().parent.parent / "pageweb"
STATIC_FILES = {"index.html", "script.js", "planning-rules.js", "styles.css", "Cours.json"}
COOKIE_NAME = "cheminement_profile"
MAX_BODY = 64 * 1024
logger = logging.getLogger(__name__)


def reply(status, data):
    return JSONResponse(data, status_code=status, headers={"Cache-Control": "no-store"})


def profile_id(request):
    token = request.cookies.get(COOKIE_NAME, "")
    return token if re.fullmatch(r"[a-f0-9]{64}", token) else secrets.token_hex(32)


def with_cookie(response, token):
    response.set_cookie(COOKIE_NAME, token, httponly=True, samesite="strict", max_age=365 * 24 * 3600)
    return response


class InvalidBody(Exception):
    def __init__(self, status, reason):
        self.status, self.reason = status, reason


async def read_json(request):
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise InvalidBody(415, "Content-Type application/json requis.")
    size, chunks = 0, []
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_BODY:
            raise InvalidBody(413, "Requête trop volumineuse.")
        chunks.append(chunk)
    try:
        return json.loads(b"".join(chunks))
    except (ValueError, UnicodeDecodeError):
        raise InvalidBody(400, "JSON invalide.")


def create_app(catalog_service=None, database=None):
    app = FastAPI(title="Mon cheminement", version="3.0")
    catalog = catalog_service or CatalogService()
    plans = PlanService(catalog)
    states = StateService(database or Database(), plans)

    @app.exception_handler(InvalidBody)
    async def body_error(request, error):
        return reply(error.status, {"reason": error.reason})

    @app.exception_handler(sqlite3.Error)
    async def database_error(request, error):
        logger.warning("Erreur SQLite : %s", error)
        return reply(503, {"reason": "Le stockage SQLite est indisponible."})

    @app.get("/api/health")
    async def health():
        return reply(200, {"status": "ok"})

    @app.get("/api/programs/{program_id}/catalog")
    async def get_catalog(program_id: str):
        if program_id not in PROGRAM_IDS:
            return reply(404, {"error": "Programme inconnu."})
        try:
            return reply(200, await catalog.get_catalog(program_id))
        except Exception:
            logger.exception("Catalogue Planifium indisponible")
            return reply(503, {"error": "Le catalogue Planifium est momentanément indisponible."})

    @app.post("/api/plans/validate")
    async def validate(request: Request):
        data = await read_json(request)
        try:
            status, body = await plans.validate(data)
            return reply(status, body)
        except Exception:
            logger.exception("Validation impossible")
            return reply(503, {"valid": False, "reason": "Le catalogue Planifium est momentanément indisponible."})

    @app.get("/api/state")
    async def get_state(request: Request):
        token = profile_id(request)
        return with_cookie(reply(200, states.get(token)), token)

    async def save_state(request: Request, migrate=False):
        token = profile_id(request)
        data = await read_json(request)
        try:
            status, body = await states.save(token, data, migrate=migrate)
        except sqlite3.Error:
            raise
        except Exception:
            logger.exception("Impossible de valider le plan")
            status, body = 503, {"reason": "Le catalogue Planifium est momentanément indisponible."}
        return with_cookie(reply(status, body), token)

    @app.put("/api/state")
    async def put_state(request: Request):
        return await save_state(request)

    @app.post("/api/state/import")
    async def import_state(request: Request):
        return await save_state(request, migrate=True)

    @app.delete("/api/state")
    async def delete_state(request: Request):
        token = profile_id(request)
        status, body = states.reset(token, await read_json(request))
        return with_cookie(reply(status, body), token)

    @app.get("/")
    async def index():
        return FileResponse(WEB_ROOT / "index.html")

    @app.get("/{filename}")
    async def file(filename: str):
        if filename not in STATIC_FILES:
            return reply(404, {"error": "Ressource introuvable."})
        return FileResponse(WEB_ROOT / filename)

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", "8000")))
