"""Migrate local SQLite (data/platform.db) schema and rows to Supabase PostgreSQL."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))

from sqlalchemy import create_engine, inspect, text
from core import Base, env
import auth, sources, service, growth  # noqa: F401 - register all SQLAlchemy models


def normalize_pg(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def main() -> int:
    target_url = env("DATABASE_URL") or ""
    if not target_url or target_url.startswith("sqlite"):
        print("Set DATABASE_URL in .env to your Supabase PostgreSQL connection string first.")
        return 1

    sqlite_path = root / "data" / "platform.db"
    if not sqlite_path.exists():
        print(f"No local SQLite file at {sqlite_path}; creating empty schema on Supabase.")
        pg = create_engine(normalize_pg(target_url), hide_parameters=True, pool_pre_ping=True)
        Base.metadata.create_all(pg)
        print("Schema created on Supabase PostgreSQL.")
        return 0

    src = create_engine(f"sqlite:///{sqlite_path.as_posix()}")
    dst = create_engine(normalize_pg(target_url), hide_parameters=True, pool_pre_ping=True)

    Base.metadata.create_all(dst)
    src_tables = set(inspect(src).get_table_names())

    with src.connect() as sconn, dst.begin() as dconn:
        for table in Base.metadata.sorted_tables:
            if table.name not in src_tables:
                continue
            existing = dconn.execute(text(f'SELECT COUNT(*) FROM "{table.name}"')).scalar() or 0
            if existing > 0:
                print(f"Skipping {table.name}: target already has {existing} rows.")
                continue
            rows = sconn.execute(table.select()).mappings().all()
            if rows:
                dconn.execute(table.insert(), [dict(r) for r in rows])
            print(f"Migrated {len(rows)} rows -> {table.name}")
            if "id" in table.c and rows:
                dconn.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('\"{table.name}\"', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM \"{table.name}\"), 1), true)"
                    )
                )
    print("Supabase PostgreSQL migration complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
