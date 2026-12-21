from datetime import datetime, timezone
from pathlib import Path
from hashlib import sha256
from secrets import token_urlsafe
from fastapi import Depends, HTTPException, Request
from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    JSON,
    ForeignKey,
)
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv
from argon2 import PasswordHasher
import os

root = Path(__file__).resolve().parents[1]
load_dotenv(root / ".env")
load_dotenv(root.parent / ".env")
env = os.getenv
prod = env("APP_ENV") == "production"
origins = [
    s.strip().rstrip("/")
    for s in env("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(
        ","
    )
]
if not prod:
    origins += ["http://localhost:3000", "http://127.0.0.1:3000"]
url = env("DATABASE_URL") or "sqlite:///" + (root / "data" / "platform.db").as_posix()
if url.startswith("postgres://"):
    url = "postgresql+psycopg://" + url[len("postgres://") :]
elif url.startswith("postgresql://"):
    url = "postgresql+psycopg://" + url[len("postgresql://") :]
is_pg = url.startswith("postgresql")
engine = create_engine(
    url,
    hide_parameters=True,
    pool_pre_ping=True,
    **(
        {
            "pool_size": 10,
            "max_overflow": 20,
            "pool_recycle": 300,
            "connect_args": {"connect_timeout": 10},
        }
        if is_pg
        else {}
    ),
)
Session = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()
hasher = PasswordHasher()
roles = ("farmer", "agriculture_officer", "disaster_officer", "admin")


def stamp():
    return datetime.now(timezone.utc).isoformat()


def digest(token):
    return sha256(token.encode()).hexdigest()


class User(Base):
    __tablename__ = "accounts"
    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    password = Column(String)
    google = Column(String, unique=True)
    role = Column(String, default="farmer", nullable=False)
    farm = Column(JSON)
    key = Column(String, default=lambda: token_urlsafe(18), unique=True)
    __table_args__ = {"sqlite_autoincrement": True}


class Ticket(Base):
    __tablename__ = "tickets"
    token = Column(String, primary_key=True)
    uid = Column(Integer, ForeignKey("accounts.id"))
    purpose = Column(String)
    expires = Column(Integer)


class Item(Base):
    __tablename__ = "items"
    id = Column(Integer, primary_key=True)
    kind = Column(String, index=True)
    owner = Column(Integer, index=True)
    state = Column(String)
    unique_key = Column(String, unique=True)
    data = Column(JSON, nullable=False)
    at = Column(String, default=stamp)


class Receipt(Base):
    __tablename__ = "deliveries"
    uid = Column(Integer, ForeignKey("accounts.id"), primary_key=True)
    aid = Column(Integer, ForeignKey("items.id"), primary_key=True)
    opened = Column(String)
    acknowledged = Column(String)
    pushed = Column(String)


def database():
    with Session() as db:
        yield db


def current(request: Request, db=Depends(database)):
    from time import time

    ticket = db.get(Ticket, digest(request.cookies.get("v2", "")))
    if ticket and ticket.purpose == "session" and ticket.expires > time():
        user = db.get(User, ticket.uid)
        if user:
            return user
    raise HTTPException(401, "Sign in")


def staff(user=Depends(current)):
    if user.role not in roles[1:]:
        raise HTTPException(403, "Access denied")
    return user


def admin(user=Depends(staff)):
    if user.role != "admin":
        raise HTTPException(403, "Access denied")
    return user


def audit(db, user, event):
    db.add(Item(kind="log", owner=user.id, data={"event": event}))


def public(user):
    return dict(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        farm=user.farm,
        key=user.key,
    )
