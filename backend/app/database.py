"""SQLAlchemy engine, session management, and connection validation."""

from __future__ import annotations

from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


def _create_engine(url: str):
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(
        url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine = _create_engine(settings.sqlalchemy_database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def validate_db_connection(db_engine=engine) -> dict[str, str | bool]:
    """Verify database connectivity with a lightweight SELECT 1 query."""
    try:
        with db_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"connected": True, "dialect": db_engine.dialect.name}
    except Exception as exc:
        return {"connected": False, "dialect": db_engine.dialect.name, "error": str(exc)}
