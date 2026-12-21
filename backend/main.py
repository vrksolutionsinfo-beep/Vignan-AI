from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.exc import IntegrityError
from core import (
    Base,
    engine,
    Session,
    origins,
    Item,
    current,
    staff,
    database,
    audit,
    stamp,
    digest,
    env,
)
from service import Input, show, rows, groups, Receipt
import auth, sources, service, growth
from pydantic import Field
from typing import Literal
from datetime import datetime, timezone, timedelta
from time import monotonic
from functools import lru_cache
import requests
import re


def screening():
    with Session() as db:
        farms = [u.farm for u in groups(db)]
    for farm in farms:
        try:
            result = sources.summary(farm["lat"], farm["lon"])
        except HTTPException:
            continue
        if (result["score"] or 0) < 90:
            continue
        now = datetime.now(timezone.utc)
        key = digest(str((farm["district"], farm["mandal"], now.date())))
        with Session() as db:
            db.add(
                Item(
                    kind="alert",
                    state="pending",
                    unique_key=key,
                    data=dict(
                        district=farm["district"],
                        mandals=[farm["mandal"]],
                        kind="flood",
                        severity="Advisory",
                        until=(now + timedelta(days=1)).isoformat(),
                        source="Risk engine",
                        en="Rainfall and modelled river flow need local verification.",
                        te="వర్షపాతం, నదీ ప్రవాహంపై స్థానిక నిర్ధారణ అవసరం.",
                        action="Check local conditions with your officer.",
                        actionTe="స్థానిక పరిస్థితులను అధికారిని అడగండి.",
                    ),
                )
            )
            try:
                db.commit()
            except IntegrityError:
                db.rollback()


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    scheduler = BackgroundScheduler()
    scheduler.add_job(screening, "interval", hours=6, coalesce=True, max_instances=1)
    growth.seed()
    for hour, minute in ((12, 30), (18, 30)):
        scheduler.add_job(growth.ingest, "cron", hour=hour, minute=minute, timezone="Asia/Kolkata", coalesce=True, max_instances=1)
    scheduler.add_job(growth.reminders, "cron", hour=7, minute=0, timezone="Asia/Kolkata", coalesce=True, max_instances=1)
    scheduler.add_job(growth.disease_risk, "cron", hour=6, minute=0, timezone="Asia/Kolkata", coalesce=True, max_instances=1)
    scheduler.start()
    if env("DATA_GOV_IN_API_KEY"):
        with Session() as db:
            has_live = db.query(growth.Price.id).filter(growth.Price.source != "Sample data").first()
        if not has_live:
            import threading
            threading.Thread(target=growth.ingest, daemon=True).start()
    yield
    scheduler.shutdown(wait=False)


app = FastAPI(lifespan=lifespan)
for module in (auth, sources, service, growth):
    app.include_router(module.router)
attempts = {}


@app.middleware("http")
async def checks(request: Request, call_next):
    if request.method not in ("GET", "OPTIONS", "HEAD"):
        if request.headers.get("x-vignan") != "1" or request.headers.get(
            "origin"
        ) not in [None, *origins]:
            return JSONResponse({"detail": "Request refused"}, 403)
        if request.url.path in [
            "/api/" + x
            for x in ("signin", "signup", "forgot", "reset", "google", "challenge", "delete-request", "delete-confirm")
        ]:
            ip = request.client.host if request.client else "local"
            now = monotonic()
            hits = [t for t in attempts.get(ip, []) if now - t < 60]
            if len(hits) >= 30:
                return JSONResponse({"detail": "Try again in one minute"}, 429)
            attempts[ip] = hits + [now]
    result = await call_next(request)
    result.headers["Cache-Control"] = "no-store"
    return result


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["X-Vignan", "Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Check all fields"}, 422)


@app.get("/health")
def health():
    with engine.connect() as c:
        c.exec_driver_sql("SELECT 1")
    return {"app": "Vignan AI", "version": 2, "status": "healthy"}


@app.post("/api/review")
def review(user=Depends(current), db=Depends(database)):
    if not user.farm:
        raise HTTPException(409, "Set up your farm")
    if not rows(db, "request").filter_by(owner=user.id, state="pending").first():
        db.add(
            Item(
                owner=user.id,
                kind="request",
                state="pending",
                data={k: v for k, v in user.farm.items() if k not in ("lat", "lon")},
            )
        )
        db.commit()
    return {"done": True}


class Advice(Input):
    crop: str = Field(min_length=1)
    en: str = Field(min_length=1, max_length=1000)
    te: str = Field(min_length=1, max_length=1000)
    reason: str = Field(min_length=1)
    risks: str = Field(min_length=1)
    confidence: Literal["Low", "Medium", "High"]
    source: str = Field(min_length=1)


@app.post("/api/review/{rid}")
def advise(rid: int, data: Advice, user=Depends(staff), db=Depends(database)):
    if user.role == "disaster_officer":
        raise HTTPException(403, "Access denied")
    row = rows(db, "request").filter_by(id=rid, state="pending").first()
    if not row:
        raise HTTPException(404, "Already reviewed")
    row.state = "approved"
    row.data = data.model_dump()
    row.at = stamp()
    audit(db, user, f"Advice {rid} approved")
    db.commit()
    return {"done": True}


@app.get("/api/advice")
def advice(user=Depends(current), db=Depends(database)):
    return [
        show(r) for r in rows(db, "request").filter_by(owner=user.id, state="approved")
    ]


class Feedback(Input):
    key: str
    rating: Literal["useful", "incorrect", "unclear"]


@app.post("/api/feedback/{rid}")
def feedback(rid: int, data: Feedback, user=Depends(current), db=Depends(database)):
    row = db.get(Item, rid)
    if (
        user.key != data.key
        or not row
        or not (
            (row.kind == "request" and row.owner == user.id and row.state == "approved")
            or db.get(Receipt, (user.id, rid))
        )
    ):
        raise HTTPException(403, "Access denied")
    key = digest(f"feedback:{user.id}:{rid}")
    item = db.query(Item).filter_by(unique_key=key).first() or Item(
        kind="feedback", unique_key=key, owner=user.id
    )
    item.data = {"item": rid, "rating": data.rating}
    item.at = stamp()
    db.add(item)
    db.commit()
    return {"done": True}


class Question(Input):
    text: str = Field(min_length=1, max_length=500)
    lang: Literal["en", "te"]


@lru_cache(2)
def token(period):
    r = requests.post(
        "https://iam.cloud.ibm.com/identity/token",
        data={
            "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
            "apikey": env("WATSONX_API_KEY"),
        },
        timeout=6,
    )
    r.raise_for_status()
    return r.json()["access_token"]


@app.post("/api/ask")
def ask(q: Question, user=Depends(current), db=Depends(database)):
    te = q.lang == "te"
    fallback = (
        "నిర్ధారిత సమాధానం లేదు. లక్షణాలకు పంట వైద్యుడు, నీటి అంచనాకు నీటి నిర్వహణ చూడండి. మందుల మోతాదు ఊహించవద్దు."
        if te
        else "No verified answer. Check symptoms in Crop Doctor or rainfall and ET₀ in Water management. Never guess a chemical dose."
    )
    if not user.farm:
        return {"text": fallback}
    if re.search("pesticide|dose|chemical|fungicide|spray|insecticide|మందు|మోతాదు|పిచికారీ", q.text, re.I):
        return {"text": fallback}
    import local_help
    local = local_help.answer(q.text, q.lang, user, db)
    if local:
        return local
    cloud = env("ENABLE_WATSONX", "0") == "1"
    weather = re.search("rain|weather|forecast|వర్ష|వాతావరణ", q.text, re.I)
    if not weather and not cloud:
        return {"text": fallback}
    passages = [
        r[q.lang] + " · " + r["source"] + " · " + r["at"] for r in advice(user, db)[:10]
    ]
    try:
        result = sources.summary(user.farm["lat"], user.farm["lon"])
        if result["days"]:
            rain = " · ".join(
                d["date"] + " " + str(d["rain"]) + " mm"
                for d in result["days"][:2]
                if d["rain"] is not None
            )
            if rain:
                text = (
                    ("వర్ష సూచన " if te else "Rain forecast ")
                    + rain
                    + " · Open-Meteo · "
                    + result["updated"]
                )
                if re.search("rain|weather|forecast|వర్ష|వాతావరణ", q.text, re.I):
                    return {"text": text}
                passages.append(text)
    except HTTPException:
        pass
    if cloud and passages and env("WATSONX_API_KEY") and env("WATSONX_URL"):
        try:
            output = sources.fetch(
                "watsonx",
                env("WATSONX_URL").rstrip("/") + "/ml/v1/text/chat",
                {"version": "2024-05-31"},
                headers={"Authorization": "Bearer " + token(int(monotonic() / 600))},
                body={
                    "project_id": env("WATSONX_PROJECT_ID"),
                    "model_id": env("WATSONX_MODEL_ID")
                    or "meta-llama/llama-3-3-70b-instruct",
                    "messages": [
                        {
                            "role": "system",
                            "content": "Return only the 1-based passage number answering the question, or 0 if unsupported.",
                        },
                        {
                            "role": "user",
                            "content": str(list(enumerate(passages, 1)))
                            + " Question: "
                            + q.text,
                        },
                    ],
                    "max_tokens": 8,
                },
            )
            selection = int(output["choices"][0]["message"]["content"])
            if 0 < selection <= len(passages):
                return {"text": passages[selection - 1]}
        except (
            HTTPException,
            requests.RequestException,
            KeyError,
            IndexError,
            ValueError,
            TypeError,
        ):
            return {
                "text": ("watsonx అందుబాటులో లేదు. " if te else "watsonx unavailable. ")
                + fallback
            }
    return {"text": fallback}
