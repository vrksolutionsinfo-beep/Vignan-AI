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
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr, Field, ConfigDict, TypeAdapter
from sqlalchemy.exc import IntegrityError
from secrets import compare_digest, token_urlsafe
from time import time
from urllib.parse import urlencode
from argon2.exceptions import VerificationError
from email.message import EmailMessage
import requests, smtplib, ssl
from jose import jwt, JWTError
from functools import lru_cache

router = APIRouter(prefix="/api")
google_id = env("GOOGLE_CLIENT_ID") or env("NEXT_PUBLIC_GOOGLE_CLIENT_ID")
google_secret = env("GOOGLE_CLIENT_SECRET")
google_redirect = env("GOOGLE_REDIRECT_URI")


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


def _google_config():
    cid = google_id or env("GOOGLE_CLIENT_ID") or env("NEXT_PUBLIC_GOOGLE_CLIENT_ID") or ""
    secret = google_secret or env("GOOGLE_CLIENT_SECRET") or ""
    redirect = google_redirect or env("GOOGLE_REDIRECT_URI") or ""
    return cid, secret, redirect


def _safe_next(next_path: str) -> str:
    if next_path.startswith("/") and not next_path.startswith("//") and ":" not in next_path:
        return next_path
    return ""


def _redirect_uri(request: Request, configured: str) -> str:
    if configured:
        return configured
    proto = request.headers.get("x-forwarded-proto") or request.url.scheme or "http"
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or ""
    origin = f"{proto}://{host}".rstrip("/")
    if host and origin in origins:
        return origin + "/api/google/callback"
    return origins[0] + "/api/google/callback"


def _verify_google_id_token(token: str, client_id: str, expected_nonce: str):
    info = jwt.decode(
        token,
        certificates(int(time() / 300)),
        algorithms=["RS256"],
        audience=client_id,
        issuer=["https://accounts.google.com", "accounts.google.com"],
        options={
            "require_aud": True,
            "require_iss": True,
            "require_exp": True,
            "require_sub": True,
        },
    )
    if info["nonce"] != expected_nonce or info["email_verified"] is not True:
        raise ValueError
    email = str(TypeAdapter(EmailStr).validate_python(info["email"])).lower()
    return info, email


def _signin_google_user(db, info, email: str, request: Request, response: Response):
    user = db.query(User).filter_by(google=info["sub"]).first()
    if not user:
        user = db.query(User).filter_by(email=email).first()
        if user:
            try:
                signed_in = current(request, db)
            except HTTPException:
                signed_in = None
            if user.google or not signed_in or signed_in.id != user.id:
                raise HTTPException(409, "Sign in with your password first")
        else:
            user = User(name=info.get("name") or email, email=email)
            db.add(user)
        user.google = info["sub"]
    return session(db, user, response)


def _destination(user: User, next_path: str = "") -> str:
    safe = _safe_next(next_path)
    if user.role == "admin":
        return "/admin"
    if user.role != "farmer":
        return "/officer"
    if user.farm:
        return safe or "/home"
    return f"/onboarding?next={safe}" if safe else "/onboarding"


@router.post("/challenge")
def challenge(response: Response, db=Depends(database)):
    cid, secret, _ = _google_config()
    if not cid:
        raise HTTPException(503, "Google unavailable")
    nonce = issue(db, None, "google", 900)
    db.commit()
    response.set_cookie(
        "gflow", nonce, httponly=True, samesite="lax", secure=prod, max_age=900
    )
    return {"nonce": nonce, "client_id": cid, "oauth": bool(cid and secret)}


class Identity(Form):
    credential: str = Field(max_length=16000)


@lru_cache(2)
def certificates(period):
    result = requests.get("https://www.googleapis.com/oauth2/v3/certs", timeout=6)
    result.raise_for_status()
    return result.json()


@router.post("/google")
def google(data: Identity, request: Request, response: Response, db=Depends(database)):
    cid, _, _ = _google_config()
    nonce = request.cookies.get("gflow", "")
    if not cid or not nonce:
        raise HTTPException(400, "Google unavailable")
    try:
        info, email = _verify_google_id_token(data.credential, cid, nonce)
    except (KeyError, ValueError, JWTError, requests.RequestException):
        raise HTTPException(400, "Google verification failed")
    consume(db, nonce, "google")
    response.delete_cookie("gflow")
    return _signin_google_user(db, info, email, request, response)


@router.get("/google/login")
def google_login(request: Request, next: str = "", db=Depends(database)):
    cid, secret, configured_redirect = _google_config()
    if not cid or not secret:
        raise HTTPException(503, "Google OAuth unavailable")
    state = token_urlsafe(24)
    nonce = token_urlsafe(24)
    ticket_value = f"{state}:{nonce}"
    db.query(Ticket).filter(Ticket.expires <= time()).delete()
    db.add(
        Ticket(
            token=digest(ticket_value),
            uid=None,
            purpose="oauth",
            expires=int(time()) + 900,
        )
    )
    db.commit()
    safe = _safe_next(next)
    params = urlencode(
        {
            "client_id": cid,
            "redirect_uri": _redirect_uri(request, configured_redirect),
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "nonce": nonce,
            "prompt": "select_account",
        }
    )
    redirect = RedirectResponse(
        f"https://accounts.google.com/o/oauth2/auth?{params}", status_code=302
    )
    redirect.set_cookie(
        "goauth",
        f"{state}:{nonce}:{safe}",
        httponly=True,
        samesite="lax",
        secure=prod,
        max_age=900,
    )
    return redirect


@router.get("/google/callback")
def google_callback(
    request: Request,
    code: str = "",
    state: str = "",
    error: str = "",
    db=Depends(database),
):
    cid, secret, configured_redirect = _google_config()
    raw_cookie = request.cookies.get("goauth", "")
    parts = raw_cookie.split(":", 2)
    if error or not code or not state or len(parts) != 3 or not cid or not secret:
        resp = RedirectResponse("/sign-in?oauth_error=Google+sign-in+cancelled", 302)
        resp.delete_cookie("goauth")
        return resp
    cookie_state, nonce, next_path = parts
    if not compare_digest(cookie_state, state):
        resp = RedirectResponse("/sign-in?oauth_error=Google+verification+failed", 302)
        resp.delete_cookie("goauth")
        return resp
    try:
        consume(db, f"{cookie_state}:{nonce}", "oauth")
        token_resp = requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": cid,
                "client_secret": secret,
                "redirect_uri": _redirect_uri(request, configured_redirect),
                "grant_type": "authorization_code",
            },
            timeout=8,
        )
        token_resp.raise_for_status()
        id_token = token_resp.json().get("id_token", "")
        if not id_token:
            raise ValueError("Missing id_token")
        info, email = _verify_google_id_token(id_token, cid, nonce)
        placeholder = Response()
        _signin_google_user(db, info, email, request, placeholder)
    except HTTPException as exc:
        db.rollback()
        msg = urlencode({"oauth_error": str(exc.detail)})
        resp = RedirectResponse(f"/sign-in?{msg}", 302)
        resp.delete_cookie("goauth")
        return resp
    except (KeyError, ValueError, JWTError, requests.RequestException):
        db.rollback()
        resp = RedirectResponse("/sign-in?oauth_error=Google+verification+failed", 302)
        resp.delete_cookie("goauth")
        return resp
    target = _destination(
        db.query(User).filter_by(google=info["sub"]).first(), next_path
    )
    resp = RedirectResponse(target, 302)
    for header, value in placeholder.raw_headers:
        if header.lower() == b"set-cookie":
            resp.raw_headers.append((header, value))
    resp.delete_cookie("goauth")
    return resp
