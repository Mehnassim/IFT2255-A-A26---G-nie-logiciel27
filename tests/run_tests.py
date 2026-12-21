"""Lance les deux phases de tests ou seulement la phase demandée."""
import argparse
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest

import uvicorn
from tests.fixture_server import fixture_app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase", choices=("2", "3"), help="Limiter les tests à cette phase")
    phase = parser.parse_args().phase
    phases = [phase] if phase else ["2", "3"]
    if "3" in phases:
        suite = unittest.defaultTestLoader.discover("tests", pattern="test_*.py")
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        if not result.wasSuccessful():
            return 1
    scripts = [f"tests/phase{number}.test.cjs" for number in phases]
    with tempfile.TemporaryDirectory() as directory, socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        app = fixture_app(Path(directory) / "frontend-tests.sqlite3")
        server = uvicorn.Server(uvicorn.Config(app, log_level="error", lifespan="off"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        thread.start()
        try:
            for _ in range(200):
                if server.started:
                    break
                time.sleep(0.01)
            if not server.started:
                raise RuntimeError("Le serveur de test ne démarre pas.")
            env = {**os.environ, "TEST_API_URL": f"http://127.0.0.1:{port}"}
            return subprocess.run(["node", "--test", *scripts], env=env).returncode
        finally:
            server.should_exit = True
            thread.join(timeout=10)


if __name__ == "__main__":
    sys.exit(main())
