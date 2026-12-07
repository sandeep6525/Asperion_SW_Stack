"""
Asperion Enterprise OS - Database Connection & Session Setup
"""
import os
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

_db_url = settings.DATABASE_URL
_is_sqlite = _db_url.startswith("sqlite")

if _is_sqlite:
    engine = create_engine(
        _db_url,
        connect_args={"check_same_thread": False, "timeout": 30},
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=15000")
        cursor.close()
else:
    _pg_connect_args = {}
    _sslmode = os.environ.get("DB_SSLMODE", "").strip()
    if _sslmode:
        _pg_connect_args["sslmode"] = _sslmode
    engine = create_engine(
        _db_url,
        pool_size=10,
        max_overflow=20,
        pool_pre_ping=True,
        pool_recycle=1800,
        connect_args=_pg_connect_args,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def ensure_audit_ddl(sql: str) -> str:
    """Adapt SQLite inline DDL (AUTOINCREMENT/DATETIME) to PostgreSQL (SERIAL/TIMESTAMP)."""
    if engine.dialect.name == "postgresql":
        return sql.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY").replace("DATETIME", "TIMESTAMP")
    return sql


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
