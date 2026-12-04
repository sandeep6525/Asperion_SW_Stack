"""
Asperion Enterprise Operating System - Global Configuration & Settings
"""
import os
import secrets
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent
_ENV_MODE = os.environ.get("ENVIRONMENT", "development").strip().lower()
_IS_PROD = _ENV_MODE in {"production", "prod"}


def _resolve_secret(env_name: str, min_len: int = 16) -> str:
    val = (os.environ.get(env_name) or "").strip()
    if _IS_PROD:
        if not val or len(val) < min_len or val.startswith("dev-") or "change-in-prod" in val:
            raise RuntimeError(f"Production environment requires a strong {env_name} environment variable.")
        return val
    return val if val else secrets.token_urlsafe(32)


class Settings(BaseSettings):
    PROJECT_NAME: str = "Asperion Enterprise OS"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = _ENV_MODE

    # Explicit CORS allowlist (never '*' with allow_credentials=True)
    CORS_ALLOW_ORIGINS: str = os.environ.get(
        "CORS_ALLOW_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080",
    )

    def get_cors_origins(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ALLOW_ORIGINS.split(",") if o.strip() and o.strip() != "*"]
        if not origins:
            return ["http://localhost:5173", "http://127.0.0.1:8080"]
        return origins

    # Corporate Entity Details
    COMPANY_NAME: str = "ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED"
    CIN: str = "U85500KA2026OPC222069"
    REGISTERED_OFFICE: str = "Flat No.304, 3 Floor, Type4, Lakshith Properties, Horamavu, Bangalore North, Bangalore - 560043, Karnataka, India"
    PAN: str = "AAACA1234D"
    TAN: str = "BLRA12345D"
    GSTIN: str = "29AAACA1234D1Z5"
    DEFAULT_STATE: str = "Karnataka"
    STATE_CODE: str = "29"
    FOUNDER_DIRECTOR: str = "Varadi Vijay (Director / Sole Member)"
    PRIMARY_DOMAIN: str = "asperion.in"
    DESIGNATED_EMAIL: str = "contact@asperion.in"

    # Database
    DATABASE_URL: str = f"sqlite:///{BASE_DIR / 'asperion.db'}"

    # Statutory Defaults (India)
    PF_EMPLOYER_RATE: float = 0.12
    PF_EMPLOYEE_RATE: float = 0.12
    PF_WAGE_CEILING: float = 15000.0
    ESI_EMPLOYER_RATE: float = 0.0325
    ESI_EMPLOYEE_RATE: float = 0.0075
    ESI_WAGE_CEILING: float = 21000.0
    KARNATAKA_PTAX_SLAB: float = 200.0  # Monthly PT for gross > Rs 25,000
    GRATUITY_RATE: float = 0.0481      # 15/26 days per year (approx 4.81% of basic)

    # CERT-In Regulatory Notification SLA (Hours)
    CERT_IN_REPORTING_HOURS: int = 6

    # Secret Key for JWT / Sessions (never hardcoded in production)
    SECRET_KEY: str = _resolve_secret("SECRET_KEY", min_len=32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    # Integrated Finance Workbench (CFO Edition) Engine & Database
    FINANCE_EMBEDDED: bool = os.environ.get("FINANCE_EMBEDDED", "1").lower() in {"1", "true", "yes"}
    FINANCE_SERVICE_URL: str = os.environ.get("FINANCE_SERVICE_URL", "")
    FINANCE_DB_PATH: str = os.environ.get(
        "FINANCE_DB",
        str(BASE_DIR / "asperion.db"),
    )
    FINANCE_ADMIN_TOKEN: str = _resolve_secret("FINANCE_ADMIN_TOKEN")
    FINANCE_APPROVER_TOKEN: str = _resolve_secret("FINANCE_APPROVER_TOKEN")
    FINANCE_ANALYST_TOKEN: str = _resolve_secret("FINANCE_ANALYST_TOKEN")
    FINANCE_FOUNDER_TOKEN: str = _resolve_secret("FINANCE_FOUNDER_TOKEN")
    FINANCE_VIEWER_TOKEN: str = _resolve_secret("FINANCE_VIEWER_TOKEN")

    class Config:
        env_file = ".env"

settings = Settings()
