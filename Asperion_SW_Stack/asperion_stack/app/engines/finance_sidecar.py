"""
Manages the embedded Finance Workbench (CFO Edition) engine inside Asperion Enterprise OS.
Runs `app.finance_engine.server.Handler` in-process on an ephemeral loopback port
backed by the isolated `finance.db` (separate from `asperion.db`), making Asperion
a single self-contained application with zero external process or port conflicts.
"""
from http.server import ThreadingHTTPServer
from pathlib import Path
import threading
from typing import Optional

from app.config import settings


class FinanceSidecarManager:
    def __init__(self) -> None:
        self._server: Optional[ThreadingHTTPServer] = None
        self._thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()

    def ensure_started(self) -> str:
        if settings.FINANCE_SERVICE_URL and not settings.FINANCE_EMBEDDED:
            return settings.FINANCE_SERVICE_URL

        with self._lock:
            if self._server is not None:
                return f"http://127.0.0.1:{self._server.server_port}"

            if settings.FINANCE_SERVICE_URL:
                return settings.FINANCE_SERVICE_URL

            from app.finance_engine import server as fin_server
            from app.finance_engine.store import initialize

            db_path = settings.FINANCE_DB_PATH
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
            fin_server.DB = db_path
            fin_server.ROOT = Path(__file__).resolve().parent.parent / "finance_data"
            initialize(db_path)

            srv = ThreadingHTTPServer(("127.0.0.1", 0), fin_server.Handler)
            srv.users = {
                "asperion-admin": {"token": settings.FINANCE_ADMIN_TOKEN, "role": "admin", "title": "System Administrator"},
                "asperion-approver": {"token": settings.FINANCE_APPROVER_TOKEN, "role": "approver", "title": "Finance Head / Approver"},
                "asperion-analyst": {"token": settings.FINANCE_ANALYST_TOKEN, "role": "analyst", "title": "Financial Analyst"},
                "asperion-founder": {"token": settings.FINANCE_FOUNDER_TOKEN, "role": "founder", "title": "Founder / CEO"},
                "asperion-viewer": {"token": settings.FINANCE_VIEWER_TOKEN, "role": "viewer", "title": "Auditor / Viewer"},
            }
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            self._server = srv
            self._thread = thread
            url = f"http://127.0.0.1:{srv.server_port}"
            settings.FINANCE_SERVICE_URL = url
            return url

    def start(self) -> None:
        self.ensure_started()

    def stop(self) -> None:
        with self._lock:
            if self._server is not None:
                self._server.shutdown()
                self._server.server_close()
                self._server = None
                self._thread = None


finance_sidecar_manager = FinanceSidecarManager()
