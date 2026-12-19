from core import (
    User,
    Ticket,
    env,
    prod,
    origins,
    digest,
    hasher,
    public,
    current,
    database,
)
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    BackgroundTasks,
)
from pydantic import BaseModel, EmailStr, Field, ConfigDict, TypeAdapter
from sqlalchemy.exc import IntegrityError
from secrets import token_urlsafe
from time import time
from argon2.exceptions import VerificationError
from email.message import EmailMessage
import requests, smtplib, ssl
from jose import jwt, JWTError
from functools import lru_cache

router = APIRouter(prefix="/api")
google_id = env("GOOGLE_CLIENT_ID") or env("NEXT_PUBLIC_GOOGLE_CLIENT_ID")


class Form(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Form):
    email: EmailStr
    password: str = Field(min_length=8, max_length=256)


class Signup(Credentials):
    name: str = Field(min_length=1, max_length=100, pattern=r"\S")


class Forgot(Form):
    email: EmailStr


class Reset(Form):
    token: str = Field(min_length=30, max_length=128)
    password: str = Field(min_length=8, max_length=256)


def issue(db, uid, purpose, seconds):
    raw = token_urlsafe(36)
    db.query(Ticket).filter(Ticket.expires <= time()).delete()
    db.add(
        Ticket(
            token=digest(raw), uid=uid, purpose=purpose, expires=int(time()) + seconds
        )
    )
    return raw


def consume(db, raw, purpose):
    row = db.get(Ticket, digest(raw))
    if not row or row.purpose != purpose or row.expires <= time():
        raise HTTPException(400, "Expired or invalid link")
    uid = row.uid
    if db.query(Ticket).filter_by(token=row.token).delete() != 1:
        raise HTTPException(400, "Expired or invalid link")
    return uid


def session(db, user, response):
    try:
        db.flush()
        raw = issue(db, user.id, "session", 604800)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Account already exists")
    response.set_cookie(
        "v2", raw, httponly=True, secure=prod, max_age=604800, samesite="lax"
    )
    return public(user)


@router.get("/me")
def me(user=Depends(current)):
    return public(user)


@router.post("/signup")
def signup(data: Signup, response: Response, db=Depends(database)):
    user = User(
        email=data.email.lower(),
        name=data.name.strip(),
        password=hasher.hash(data.password),
    )
    db.add(user)
    return session(db, user, response)


@router.post("/signin")
def signin(data: Credentials, response: Response, db=Depends(database)):
    user = db.query(User).filter_by(email=data.email.lower()).first()
    try:
        if user and user.password and hasher.verify(user.password, data.password):
            return session(db, user, response)
    except VerificationError:
        pass
    raise HTTPException(401, "Check your email and password")


@router.post("/logout")
def logout(request: Request, response: Response, db=Depends(database)):
    db.query(Ticket).filter_by(token=digest(request.cookies.get("v2", ""))).delete()
    db.commit()
    response.delete_cookie("v2")
    return {"done": True}


def email_link(address, token):
    mail = EmailMessage()
    mail["Subject"] = "Vignan AI | Reset password / పాస్‌వర్డ్ మార్చండి"
    mail["From"] = env("SMTP_USER")
    mail["To"] = address
    mail.set_content(
        "Open within 20 minutes / 20 నిమిషాల్లో తెరవండి\n"
        + origins[0]
        + "/reset-password#"
        + token
    )
    try:
        with smtplib.SMTP(
            env("SMTP_HOST"), int(env("SMTP_PORT") or 587), timeout=8
        ) as client:
            client.starttls(context=ssl.create_default_context())
            client.login(env("SMTP_USER"), env("SMTP_PASSWORD"))
            client.send_message(mail)
    except OSError:
        pass


@router.post("/forgot")
def forgot(data: Forgot, tasks: BackgroundTasks, db=Depends(database)):
    if not all(env("SMTP_" + s) for s in ("HOST", "USER", "PASSWORD")):
        raise HTTPException(503, "Email service unavailable")
    user = db.query(User).filter_by(email=data.email.lower()).first()
    if user:
        db.query(Ticket).filter_by(uid=user.id, purpose="reset").delete()
        token = issue(db, user.id, "reset", 1200)
        db.commit()
        tasks.add_task(email_link, user.email, token)
    return {"done": True}


@router.post("/reset")
def reset(data: Reset, db=Depends(database)):
    uid = consume(db, data.token, "reset")
    db.get(User, uid).password = hasher.hash(data.password)
    db.query(Ticket).filter_by(uid=uid).delete()
    db.commit()
    return {"done": True}


@router.post("/challenge")
def challenge(response: Response, db=Depends(database)):
    if not google_id:
        raise HTTPException(503, "Google unavailable")
    nonce = issue(db, None, "google", 900)
    db.commit()
    response.set_cookie(
        "gflow", nonce, httponly=True, samesite="lax", secure=prod, max_age=900
    )
    return {"nonce": nonce, "client_id": google_id}


class Identity(Form):
    credential: str = Field(max_length=16000)


@lru_cache(2)
def certificates(period):
    result = requests.get("https://www.googleapis.com/oauth2/v3/certs", timeout=6)
    result.raise_for_status()
    return result.json()


@router.post("/google")
def google(data: Identity, request: Request, response: Response, db=Depends(database)):
    nonce = request.cookies.get("gflow", "")
    if not google_id or not nonce:
        raise HTTPException(400, "Google unavailable")
    try:
        info = jwt.decode(
            data.credential,
            certificates(int(time() / 300)),
            algorithms=["RS256"],
            audience=google_id,
            issuer=["https://accounts.google.com", "accounts.google.com"],
            options={
                "require_aud": True,
                "require_iss": True,
                "require_exp": True,
                "require_sub": True,
            },
        )
        if info["nonce"] != nonce or info["email_verified"] is not True:
            raise ValueError
        email = str(TypeAdapter(EmailStr).validate_python(info["email"])).lower()
    except (KeyError, ValueError, JWTError, requests.RequestException):
        raise HTTPException(400, "Google verification failed")
    consume(db, nonce, "google")
    user = db.query(User).filter_by(google=info["sub"]).first()
    if not user:
        user = db.query(User).filter_by(email=email).first()
        if user:
            if user.google or current(request, db).id != user.id:
                raise HTTPException(409, "Sign in with your password first")
        else:
            user = User(name=info.get("name") or email, email=email)
            db.add(user)
        user.google = info["sub"]
    response.delete_cookie("gflow")
    return session(db, user, response)
