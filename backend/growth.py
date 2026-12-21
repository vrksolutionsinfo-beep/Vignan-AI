"""Crop Doctor, mandi prices, hero promotions, farmer tools and account erasure."""

from core import (
    Base,
    Item,
    User,
    Ticket,
    Session,
    root,
    current,
    staff,
    admin,
    database,
    audit,
    stamp,
    digest,
    env,
    prod,
    hasher,
    origins,
)
from service import Input, Receipt, show, rows, groups
import sources
import rice
import field_crops
from starlette.concurrency import run_in_threadpool
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    UploadFile,
    File,
    Form,
    BackgroundTasks,
)
from fastapi.responses import FileResponse, PlainTextResponse
from sqlalchemy import Column, Integer, String, Float, UniqueConstraint, func
from pydantic import Field, EmailStr
from argon2.exceptions import VerificationError
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from secrets import token_urlsafe
from typing import Literal
from io import BytesIO, StringIO
import csv, json, math, re

router = APIRouter(prefix="/api")


# --------------------------------------------------------------------------- tables
class Price(Base):
    __tablename__ = "prices"
    id = Column(Integer, primary_key=True, autoincrement=True)
    day = Column(String, index=True, nullable=False)
    state = Column(String, index=True)
    district = Column(String, index=True)
    market = Column(String, nullable=False)
    commodity = Column(String, index=True, nullable=False)
    variety = Column(String, default="")
    min_price = Column(Float)
    max_price = Column(Float)
    modal_price = Column(Float)
    arrivals = Column(Float)
    source = Column(String, default="Agmarknet via data.gov.in")
    fetched = Column(String, default=stamp)
    __table_args__ = (
        UniqueConstraint("day", "market", "commodity", "variety", name="one_price"),
    )


# --------------------------------------------------------------------------- settings
def number(name, default):
    try:
        return float(env(name) or default)
    except ValueError:
        return default


UPLOADS = (
    Path(env("ARTIFACT_DIR") or "data/artifacts")
    if Path(env("ARTIFACT_DIR") or "data/artifacts").is_absolute()
    else root / (env("ARTIFACT_DIR") or "data/artifacts").lstrip("./")
) / "uploads"
MODELS = Path(env("MODEL_DIR") or root / "data" / "models")
PILOT = root / "backend" / "rice_pilot"
MAX_BYTES = int(number("UPLOAD_MAX_MB", 8) * 1024 * 1024)
MIN_CONF = number("DISEASE_MIN_CONFIDENCE", 0.6)
MIN_MARGIN = 0.15
GATE = number("MODEL_RELEASE_MIN_ACCURACY", 0.85)
GATE_RECALL, GATE_ECE, GATE_COUNT = 0.75, 0.08, 100
STATES = [s.strip() for s in (env("MARKET_STATES") or "Andhra Pradesh").split(",")]
RESOURCE = env("MARKET_RESOURCE_ID") or "9ef84268-d588-465a-a308-a864a43d0070"

TELUGU = {
    "tomato": "టమాటా",
    "onion": "ఉల్లిపాయ",
    "potato": "బంగాళదుంప",
    "chilli": "మిరప",
    "chillies": "మిరప",
    "paddy": "వరి",
    "dhan": "వరి",
    "rice": "బియ్యం",
    "maize": "మొక్కజొన్న",
    "cotton": "పత్తి",
    "groundnut": "వేరుశనగ",
    "black gram": "మినుములు",
    "urd": "మినుములు",
    "green gram": "పెసలు",
    "moong": "పెసలు",
    "banana": "అరటి",
    "mango": "మామిడి",
    "brinjal": "వంకాయ",
    "bhindi": "బెండకాయ",
    "ladies finger": "బెండకాయ",
    "cabbage": "క్యాబేజీ",
    "cauliflower": "కాలీఫ్లవర్",
    "carrot": "క్యారెట్",
    "coconut": "కొబ్బరి",
    "turmeric": "పసుపు",
    "bengal gram": "శనగలు",
    "sugarcane": "చెరకు",
    "sesamum": "నువ్వులు",
    "jowar": "జొన్న",
    "bajra": "సజ్జ",
}


def telugu(name):
    low = name.casefold()
    for k, v in TELUGU.items():
        if k in low:
            return v
    return None


def uid_key(user):
    return digest(f"{user.id}:{user.key}")[:12]


# --------------------------------------------------------------------------- notices
def push_user(uid, en, te, tag):
    """Create an in-app notice and try a web push. Returns nothing."""
    with Session() as db:
        db.add(
            Item(
                kind="notice",
                owner=uid,
                state="new",
                data={"en": en, "te": te, "tag": tag},
            )
        )
        db.commit()
        if not (env("VAPID_PRIVATE_KEY") and env("VAPID_SUBJECT")):
            return
        from pywebpush import webpush, WebPushException
        from requests.exceptions import RequestException

        for row in rows(db, "push").filter_by(owner=uid):
            s = row.data
            try:
                webpush(
                    subscription_info={
                        "endpoint": s["endpoint"],
                        "keys": {"auth": s["auth"], "p256dh": s["p256dh"]},
                    },
                    data=json.dumps(
                        {"id": tag, "text": te if s.get("lang") == "te" else en}
                    ),
                    vapid_private_key=env("VAPID_PRIVATE_KEY"),
                    vapid_claims={"sub": env("VAPID_SUBJECT")},
                    timeout=6,
                )
            except WebPushException as e:
                if e.response is not None and e.response.status_code in (404, 410):
                    db.delete(row)
                    db.commit()
            except (RequestException, ValueError):
                continue


@router.get("/notices")
def notices(user=Depends(current), db=Depends(database)):
    q = rows(db, "notice").filter_by(owner=user.id).limit(30).all()
    return {"unread": sum(r.state == "new" for r in q), "items": [show(r) for r in q]}


@router.post("/notices/read")
def read_notices(user=Depends(current), db=Depends(database)):
    db.query(Item).filter_by(kind="notice", owner=user.id, state="new").update(
        {"state": "read"}
    )
    db.commit()
    return {"done": True}


# --------------------------------------------------------------------------- hero promotions
class Promo(Input):
    title_en: str = Field(min_length=1, max_length=80)
    title_te: str = Field(min_length=1, max_length=120)
    body_en: str = Field(min_length=1, max_length=200)
    body_te: str = Field(min_length=1, max_length=300)
    cta_en: str = Field(min_length=1, max_length=30)
    cta_te: str = Field(min_length=1, max_length=40)
    url: str = Field(pattern=r"^(/[a-z0-9\-/]*|https://[^\s]+)$")
    theme: Literal["blue", "green", "aqua"] = "blue"
    sponsor: str = Field(default="", max_length=60)
    starts: date | None = None
    ends: date | None = None
    active: bool = True
    crop: str = Field(default="", max_length=40)


HOUSE = [
    dict(
        title_en="Scan your crop with Crop Doctor",
        title_te="Crop Doctorతో మీ పంటను పరిశీలించండి",
        body_en="Take a photo of a sick leaf and get sourced guidance.",
        body_te="రోగం ఉన్న ఆకు ఫోటో తీసి మార్గదర్శకం పొందండి.",
        cta_en="Open Crop Doctor",
        cta_te="Crop Doctor తెరవండి",
        url="/doctor",
        theme="green",
    ),
    dict(
        title_en="Today's mandi prices",
        title_te="ఈ రోజు మండి ధరలు",
        body_en="See crop and vegetable prices near you and set alerts.",
        body_te="మీ దగ్గరి పంటలు, కూరగాయల ధరలు చూడండి, హెచ్చరికలు పెట్టండి.",
        cta_en="See prices",
        cta_te="ధరలు చూడండి",
        url="/market",
        theme="blue",
    ),
    dict(
        title_en="Plan the season",
        title_te="సీజన్‌ను ప్లాన్ చేయండి",
        body_en="Keep tasks, spending and income for your farm in one place.",
        body_te="మీ పొలం పనులు, ఖర్చులు, ఆదాయం ఒకే చోట ఉంచండి.",
        cta_en="Open calendar",
        cta_te="క్యాలెండర్ తెరవండి",
        url="/calendar",
        theme="aqua",
    ),
]


def seed():
    with Session() as db:
        if not rows(db, "promo").first():
            for p in HOUSE:
                db.add(
                    Item(
                        kind="promo",
                        state="on",
                        data={
                            **Promo(**p).model_dump(mode="json"),
                            "views": 0,
                            "clicks": 0,
                        },
                    )
                )
        if not rows(db, "scheme").first():
            for s in SCHEMES:
                db.add(Item(kind="scheme", state="on", data=s))
        db.commit()


def live(p):
    d, today = p.data, date.today().isoformat()
    return (
        p.state == "on"
        and (not d.get("starts") or d["starts"] <= today)
        and (not d.get("ends") or d["ends"] >= today)
    )


@router.get("/promos")
def promos(db=Depends(database)):
    return [
        {k: v for k, v in show(p).items() if k not in ("views", "clicks", "state")}
        for p in rows(db, "promo").all()[::-1]
        if live(p)
    ]


@router.post("/promos/{pid}/{event}")
def promo_event(pid: int, event: Literal["view", "click"], db=Depends(database)):
    p = db.get(Item, pid)
    if not p or p.kind != "promo":
        raise HTTPException(404, "Not found")
    key = "views" if event == "view" else "clicks"
    p.data = {**p.data, key: p.data.get(key, 0) + 1}
    db.commit()
    return {"done": True}


@router.get("/admin/promos")
def promo_list(user=Depends(admin), db=Depends(database)):
    return [show(p) for p in rows(db, "promo")]


@router.post("/admin/promos")
def promo_add(data: Promo, user=Depends(admin), db=Depends(database)):
    p = Item(
        kind="promo",
        state="on" if data.active else "off",
        data={**data.model_dump(mode="json"), "views": 0, "clicks": 0},
    )
    db.add(p)
    audit(db, user, "Promotion added")
    db.commit()
    return show(p)


@router.put("/admin/promos/{pid}")
def promo_edit(pid: int, data: Promo, user=Depends(admin), db=Depends(database)):
    p = db.get(Item, pid)
    if not p or p.kind != "promo":
        raise HTTPException(404, "Not found")
    old = p.data
    p.data = {
        **data.model_dump(mode="json"),
        "views": old.get("views", 0),
        "clicks": old.get("clicks", 0),
    }
    p.state = "on" if data.active else "off"
    audit(db, user, f"Promotion {pid} edited")
    db.commit()
    return show(p)


@router.delete("/admin/promos/{pid}")
def promo_del(pid: int, user=Depends(admin), db=Depends(database)):
    db.query(Item).filter_by(id=pid, kind="promo").delete()
    audit(db, user, f"Promotion {pid} deleted")
    db.commit()
    return {"done": True}


# --------------------------------------------------------------------------- preferences
class Prefs(Input):
    pinned: list[str] = Field(default_factory=list, max_length=12)
    unit: Literal["kg", "quintal"] = "kg"


def one(db, kind, uid):
    return db.query(Item).filter_by(kind=kind, owner=uid).first()


@router.get("/prefs")
def get_prefs(user=Depends(current), db=Depends(database)):
    p = one(db, "prefs", user.id)
    return p.data if p else Prefs().model_dump()


@router.put("/prefs")
def put_prefs(data: Prefs, user=Depends(current), db=Depends(database)):
    p = one(db, "prefs", user.id) or Item(kind="prefs", owner=user.id, data={})
    p.data = data.model_dump()
    db.add(p)
    db.commit()
    return p.data


# --------------------------------------------------------------------------- market prices
def parse_records(records, source="Agmarknet via data.gov.in"):
    out = []
    for rec in records:
        r = {str(k).casefold(): v for k, v in rec.items()}
        try:
            raw_day = str(r["arrival_date"]).strip()
            day = None
            for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d"):
                try:
                    day = datetime.strptime(raw_day, fmt).date().isoformat()
                    break
                except ValueError:
                    continue
            if not day:
                continue
            modal = float(r["modal_price"])
            low = float(r.get("min_price") or modal)
            high = float(r.get("max_price") or modal)
        except (KeyError, TypeError, ValueError):
            continue
        if not all(math.isfinite(n) for n in (low, modal, high)) or not 0 < low <= modal <= high:
            continue
        if modal <= 0 or not r.get("market") or not r.get("commodity"):
            continue
        out.append(
            dict(
                day=day,
                state=str(r.get("state", "")),
                district=str(r.get("district", "")),
                market=str(r["market"]),
                commodity=str(r["commodity"]),
                variety=str(r.get("variety", "")),
                min_price=low,
                max_price=high,
                modal_price=modal,
                arrivals=None,
                source=source,
            )
        )
    return out


def store(db, items):
    if items and items[0]["source"] != "Sample data":
        db.query(Price).filter_by(source="Sample data").delete()
    seen = {}
    added = 0
    for p in items:
        key = (p["day"], p["market"], p["commodity"], p["variety"])
        if key in seen:
            continue
        with db.no_autoflush:
            row = (
                db.query(Price)
                .filter_by(day=key[0], market=key[1], commodity=key[2], variety=key[3])
                .first()
            )
        if row:
            row.min_price, row.max_price, row.modal_price = (
                p["min_price"],
                p["max_price"],
                p["modal_price"],
            )
            row.source = p["source"]
            row.fetched = stamp()
        else:
            db.add(Price(**p))
            added += 1
        seen[key] = 1
    db.commit()
    return added


def ingest():
    """Fetch current mandi prices into our own database. Returns rows added."""
    key = env("DATA_GOV_IN_API_KEY")
    if not key:
        sources.mark("agmarknet", "Not configured")
        return 0
    added = 0
    for state in STATES:
        for page in range(10):
            try:
                result = sources.fetch(
                    "agmarknet",
                    "https://api.data.gov.in/resource/" + RESOURCE,
                    {
                        "api-key": key,
                        "format": "json",
                        "limit": 500,
                        "offset": page * 500,
                        "filters[state.keyword]": state,
                    },
                    headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"},
                )
            except HTTPException:
                return added
            records = result.get("records") or []
            with Session() as db:
                added += store(db, parse_records(records))
            if len(records) < 500:
                break
    check_price_alerts()
    return added


def latest_day(db, commodity=None):
    q = db.query(func.max(Price.day))
    if commodity:
        q = q.filter(Price.commodity == commodity)
    return q.scalar()


def meta(db):
    return {
        "sample": db.query(Price.id).filter_by(source="Sample data").first() is not None,
        "configured": bool(env("DATA_GOV_IN_API_KEY"))
        or db.query(Price.id).first() is not None,
        "updated": db.query(func.max(Price.fetched)).scalar(),
        "day": latest_day(db),
        "unit": "Rs per quintal",
        "note": "Wholesale mandi prices. Your selling price can differ.",
    }


@router.get("/crops/recommend")
def crops_recommend(
    lat: float | None = Query(None, ge=6, le=38),
    lon: float | None = Query(None, ge=67, le=98),
    soil: str | None = Query(None, max_length=40),
    user=Depends(current),
    db=Depends(database),
):
    import crop_engine
    return crop_engine.recommend_crops(
        user.farm, db, Price, lat_override=lat, lon_override=lon, soil_override=soil
    )


@router.get("/market/commodities")
def commodities(q: str = "", user=Depends(current), db=Depends(database)):
    day = latest_day(db)
    if not day:
        return {**meta(db), "items": []}
    start = (date.fromisoformat(day) - timedelta(days=6)).isoformat()
    query = db.query(
        Price.commodity,
        func.max(Price.day),
        func.count(func.distinct(Price.market)),
        func.avg(Price.modal_price),
    ).filter(Price.day >= start)
    if q:
        query = query.filter(Price.commodity.ilike("%" + q.replace("%", "") + "%"))
    items = [
        dict(name=n, te=telugu(n), day=d, markets=m, modal=round(a, 1))
        for n, d, m, a in query.group_by(Price.commodity).order_by(Price.commodity)
    ]
    return {**meta(db), "items": items}


@router.get("/market/prices")
def prices(
    commodity: str,
    district: str = "",
    user=Depends(current),
    db=Depends(database),
):
    day = latest_day(db, commodity)
    if not day:
        return {**meta(db), "rows": []}
    found = db.query(Price).filter_by(commodity=commodity, day=day).all()
    mine = (district or (user.farm or {}).get("district") or "").casefold()
    found.sort(key=lambda p: (p.district.casefold() != mine, p.modal_price))
    return {
        **meta(db),
        "day": day,
        "stale": day < (date.today() - timedelta(days=3)).isoformat(),
        "rows": [
            dict(
                market=p.market,
                district=p.district,
                variety=p.variety,
                min=p.min_price,
                max=p.max_price,
                modal=p.modal_price,
                nearby=p.district.casefold() == mine,
            )
            for p in found[:60]
        ],
    }


@router.get("/market/trend")
def trend(
    commodity: str,
    days: int = 30,
    district: str = "",
    user=Depends(current),
    db=Depends(database),
):
    days = max(7, min(days, 90))
    start = (date.today() - timedelta(days=days)).isoformat()
    q = db.query(Price.day, func.avg(Price.modal_price)).filter(
        Price.commodity == commodity, Price.day >= start
    )
    if district:
        q = q.filter(Price.district.ilike(district))
    series = [
        dict(day=d, modal=round(v, 1))
        for d, v in q.group_by(Price.day).order_by(Price.day)
    ]
    note = None
    if len(series) >= 5:
        avg = sum(s["modal"] for s in series) / len(series)
        gap = (series[-1]["modal"] - avg) / avg
        note = "higher" if gap > 0.05 else "lower" if gap < -0.05 else "near"
    msp = [
        show(m)
        for m in rows(db, "msp")
        if m.data["crop"].casefold() in commodity.casefold()
    ][:1]
    return {**meta(db), "series": series, "position": note, "msp": msp}


class PriceAlert(Input):
    commodity: str = Field(min_length=1)
    district: str = ""
    direction: Literal["above", "below"]
    target: float = Field(gt=0, lt=1_000_000)


@router.get("/market/alerts")
def alert_list(user=Depends(current), db=Depends(database)):
    return [show(a) for a in rows(db, "pricealert").filter_by(owner=user.id)]


@router.post("/market/alerts")
def alert_add(data: PriceAlert, user=Depends(current), db=Depends(database)):
    if rows(db, "pricealert").filter_by(owner=user.id).count() >= 20:
        raise HTTPException(409, "Too many alerts")
    a = Item(kind="pricealert", owner=user.id, state="on", data=data.model_dump())
    db.add(a)
    db.commit()
    return show(a)


@router.delete("/market/alerts/{aid}")
def alert_del(aid: int, user=Depends(current), db=Depends(database)):
    db.query(Item).filter_by(id=aid, kind="pricealert", owner=user.id).delete()
    db.commit()
    return {"done": True}


def check_price_alerts():
    today = date.today().isoformat()
    with Session() as db:
        for a in rows(db, "pricealert").filter_by(state="on").all():
            d = a.data
            day = latest_day(db, d["commodity"])
            if not day or d.get("last") == day or day < (date.today()-timedelta(days=3)).isoformat():
                continue
            q = db.query(func.avg(Price.modal_price)).filter_by(
                commodity=d["commodity"], day=day
            )
            if d.get("district"):
                q = q.filter(Price.district.ilike(d["district"]))
            value = q.scalar()
            if value is None:
                continue
            hit = (
                value >= d["target"]
                if d["direction"] == "above"
                else value <= d["target"]
            )
            if hit:
                a.data = {**d, "last": day, "hit": today}
                db.commit()
                kg = round(value / 100, 1)
                push_user(
                    a.owner,
                    f"{d['commodity']} is {d['direction']} your target: Rs {round(value)} per quintal (Rs {kg} per kg).",
                    f"{telugu(d['commodity']) or d['commodity']} ధర మీ లక్ష్యం కంటే {'పైన' if d['direction'] == 'above' else 'కింద'} ఉంది: క్వింటాల్‌కు రూ. {round(value)}.",
                    "price",
                )


class Msp(Input):
    crop: str = Field(min_length=1)
    season: str = Field(min_length=1)
    price: float = Field(gt=0)
    year: str = Field(min_length=4)
    source: str = Field(min_length=3)


@router.post("/admin/msp")
def msp_set(data: Msp, user=Depends(admin), db=Depends(database)):
    db.query(Item).filter(
        Item.kind == "msp",
        Item.unique_key == digest("msp" + data.crop.casefold() + data.season),
    ).delete()
    db.add(
        Item(
            kind="msp",
            unique_key=digest("msp" + data.crop.casefold() + data.season),
            data=data.model_dump(),
        )
    )
    audit(db, user, f"MSP set for {data.crop}")
    db.commit()
    return {"done": True}


@router.post("/market/import")
def market_import(sheet: UploadFile = File(...), user=Depends(admin), db=Depends(database)):
    """Validate the whole Agmarknet export before changing any prices."""
    payload = sheet.file.read(2_000_001)
    if len(payload) > 2_000_000:
        raise HTTPException(413, "CSV must be under 2 MB")
    try:
        reader = csv.DictReader(StringIO(payload.decode("utf-8-sig")), strict=True)
        required = {"state", "district", "market", "commodity", "arrival_date",
                    "min_price", "max_price", "modal_price"}
        names = [s.strip().lower().replace(" ", "_") for s in reader.fieldnames or []]
        if not required.issubset(names) or len(names) != len(set(names)):
            raise HTTPException(422, "Use the original Agmarknet CSV columns")
        reader.fieldnames = names
        prices, keys = [], set()
        today = datetime.now(timezone(timedelta(hours=5,minutes=30))).date().isoformat()
        for line, row in enumerate(reader, 2):
            if line > 2001 or None in row or any(v is None for v in row.values()):
                raise HTTPException(422, "Use up to 2000 complete rows")
            row = {k:v.strip() for k,v in row.items()}
            parsed = parse_records([row], source="Admin CSV")
            if (not parsed or any(not row[k] for k in required)
                    or parsed[0]["day"] > today or any(len(v)>200 for v in row.values())):
                raise HTTPException(422, f"Invalid price or date on row {line}")
            price = parsed[0]
            key = tuple(price[k] for k in ("day","market","commodity","variety"))
            if key in keys:
                raise HTTPException(422, f"Duplicate market and variety on row {line}")
            keys.add(key)
            prices.append(price)
    except (UnicodeError, csv.Error):
        raise HTTPException(422, "Use a UTF-8 CSV file")
    if not prices:
        raise HTTPException(422, "No prices in this CSV")
    audit(db, user, f"Imported {len(prices)} market rows from CSV")
    added = store(db, prices)
    check_price_alerts()
    return {"rows":len(prices), "added":added}


@router.post("/market/sync")
def market_sync(user=Depends(admin)):
    if not env("DATA_GOV_IN_API_KEY"):
        raise HTTPException(503, "Set DATA_GOV_IN_API_KEY or import a verified CSV")
    return {"added": ingest()}


@router.post("/market/sample")
def market_sample(user=Depends(admin), db=Depends(database)):
    """Development only: labelled sample prices so screens can be tried without a feed."""
    if prod:
        raise HTTPException(403, "Access denied")
    if db.query(Price.id).filter(Price.source != "Sample data").first():
        raise HTTPException(409, "Cannot mix sample and real prices")
    today = date.today()
    items = []
    for n, base in (
        ("Tomato", 2800),
        ("Onion", 1900),
        ("Paddy(Dhan)(Common)", 2310),
        ("Chilli", 14200),
    ):
        for back in range(30):
            for mk, dist, bump in (
                ("Sample Mandi A", "Visakhapatnam", 0),
                ("Sample Mandi B", "Guntur", 90),
            ):
                wave = math.sin(back / 4) * base * 0.06
                items.append(
                    dict(
                        day=(today - timedelta(days=back)).isoformat(),
                        state="Andhra Pradesh",
                        district=dist,
                        market=mk,
                        commodity=n,
                        variety="",
                        min_price=base + wave - 200 + bump,
                        max_price=base + wave + 300 + bump,
                        modal_price=base + wave + bump,
                        arrivals=None,
                        source="Sample data",
                    )
                )
    return {"added": store(db, items)}


# --------------------------------------------------------------------------- knowledge base
class Chem(Input):
    active: str = Field(min_length=2, max_length=80)
    product_class: str = Field(default="", max_length=80)
    dose: str = Field(min_length=1, max_length=200)
    interval: str = Field(default="", max_length=120)
    phi_days: int | None = Field(default=None, ge=0, le=365)
    source: str = Field(min_length=3, max_length=200)


class Src(Input):
    title: str = Field(min_length=2, max_length=200)
    publisher: str = Field(min_length=2, max_length=120)
    year: str = Field(min_length=4, max_length=4)


class KB(Input):
    crop: str = Field(min_length=1, max_length=40)
    label: str = Field(min_length=1, max_length=80, pattern=r"^[a-z0-9_]+$")
    name_en: str = Field(min_length=1, max_length=120)
    name_te: str = Field(default="", max_length=160)
    part: str = Field(default="", max_length=80)
    cause: str = Field(default="", max_length=200)
    symptoms_en: str = Field(min_length=1, max_length=1500)
    symptoms_te: str = Field(default="", max_length=1500)
    lookalikes: str = Field(default="", max_length=600)
    conditions: str = Field(default="", max_length=600)
    spread: str = Field(default="", max_length=600)
    damage: str = Field(default="", max_length=600)
    severity_notes: str = Field(default="", max_length=600)
    cultural_en: list[str] = Field(default_factory=list, max_length=12)
    cultural_te: list[str] = Field(default_factory=list, max_length=12)
    organic_en: list[str] = Field(default_factory=list, max_length=12)
    organic_te: list[str] = Field(default_factory=list, max_length=12)
    chemical: list[Chem] = Field(default_factory=list, max_length=8)
    prevention_en: list[str] = Field(default_factory=list, max_length=12)
    prevention_te: list[str] = Field(default_factory=list, max_length=12)
    expert_when: str = Field(default="", max_length=400)
    sources: list[Src] = Field(default_factory=list, max_length=10)
    humidity_min: int | None = Field(default=None, ge=0, le=100)
    rain_mm: float | None = Field(default=None, ge=0, le=500)


def banned(db):
    return {b.data["name"].casefold() for b in rows(db, "banned")}


def vet(db, kb: KB):
    if kb.chemical:
        if not kb.sources:
            raise HTTPException(422, "Chemical advice needs a named source")
        block = banned(db)
        for c in kb.chemical:
            if c.active.casefold() in block:
                raise HTTPException(422, "Chemical not allowed")


def writer(user=Depends(staff)):
    if user.role not in ("agriculture_officer", "admin"):
        raise HTTPException(403, "Access denied")
    return user


@router.get("/expert/kb")
def kb_list(user=Depends(writer), db=Depends(database)):
    return [show(k) for k in rows(db, "kb")]


@router.post("/expert/kb")
def kb_add(data: KB, user=Depends(writer), db=Depends(database)):
    vet(db, data)
    k = Item(
        kind="kb",
        state="draft",
        owner=user.id,
        data={
            **data.model_dump(),
            "author": user.name,
            "te_reviewed": False,
            "history": [{"at": stamp(), "by": user.name, "state": "draft"}],
        },
    )
    db.add(k)
    audit(db, user, f"Knowledge entry {data.label} drafted")
    db.commit()
    return show(k)


@router.put("/expert/kb/{kid}")
def kb_edit(kid: int, data: KB, user=Depends(writer), db=Depends(database)):
    k = db.get(Item, kid)
    if not k or k.kind != "kb":
        raise HTTPException(404, "Not found")
    vet(db, data)
    old = k.data
    k.data = {
        **data.model_dump(),
        "author": old["author"],
        "te_reviewed": False,
        "history": old["history"]
        + [{"at": stamp(), "by": user.name, "state": "draft"}],
    }
    k.state = "draft"
    audit(db, user, f"Knowledge entry {kid} edited")
    db.commit()
    return show(k)


@router.post("/expert/kb/{kid}/{step}")
def kb_step(
    kid: int,
    step: Literal["submit", "approve", "retire"],
    te_reviewed: bool = False,
    user=Depends(writer),
    db=Depends(database),
):
    k = db.get(Item, kid)
    if not k or k.kind != "kb":
        raise HTTPException(404, "Not found")
    new = {"submit": "review", "approve": "approved", "retire": "retired"}[step]
    allowed = {
        "submit": ["draft"],
        "approve": ["review"],
        "retire": ["approved", "review", "draft"],
    }[step]
    if k.state not in allowed:
        raise HTTPException(409, "Not allowed now")
    if step == "approve" and k.data["author"] == user.name and k.owner == user.id:
        raise HTTPException(403, "A second person must approve")
    data = k.data
    if step == "approve":
        data = {**data, "te_reviewed": bool(te_reviewed)}
    k.data = {
        **data,
        "history": data["history"] + [{"at": stamp(), "by": user.name, "state": new}],
    }
    k.state = new
    audit(db, user, f"Knowledge entry {kid} {new}")
    db.commit()
    return show(k)


class Ban(Input):
    name: str = Field(min_length=2, max_length=80)


@router.get("/expert/banned")
def ban_list(user=Depends(writer), db=Depends(database)):
    return [show(b) for b in rows(db, "banned")]


@router.post("/expert/banned")
def ban_add(data: Ban, user=Depends(admin), db=Depends(database)):
    db.add(Item(kind="banned", data={"name": data.name}))
    audit(db, user, "Banned chemical added")
    db.commit()
    return {"done": True}


@router.delete("/expert/banned/{bid}")
def ban_del(bid: int, user=Depends(admin), db=Depends(database)):
    db.query(Item).filter_by(id=bid, kind="banned").delete()
    db.commit()
    return {"done": True}


def guidance(db, crop, label):
    k = (
        db.query(Item)
        .filter_by(kind="kb", state="approved")
        .filter(
            Item.data["label"].as_string() == label,
            Item.data["crop"].as_string() == crop,
        )
        .first()
    )
    if not k:
        return None
    d = k.data
    te_ok = d.get("te_reviewed")
    safe = {
        x: d.get(x) for x in KB.model_fields if x not in ("humidity_min", "rain_mm")
    }
    for f in ("symptoms_te", "cultural_te", "organic_te", "prevention_te", "name_te"):
        if not te_ok:
            safe[f] = None
    safe.update(id=k.id, te_reviewed=bool(te_ok), reviewed=d["history"][-1]["at"])
    return safe


# --------------------------------------------------------------------------- crop doctor
def softmax(values, temperature=1.0):
    t = max(temperature, 0.05)
    m = max(values)
    ex = [math.exp((v - m) / t) for v in values]
    s = sum(ex)
    return [e / s for e in ex]


def decide(probs, classes):
    """Return (status, top3). Status is 'result' or 'unsure'."""
    order = sorted(range(len(classes)), key=lambda i: -probs[i])[:3]
    top = [dict(label=classes[i], prob=round(probs[i], 4)) for i in order]
    gap = probs[order[0]] - (probs[order[1]] if len(order) > 1 else 0)
    other = classes[order[0]] in ("other", "unclear", "background")
    unsure = probs[order[0]] < MIN_CONF or gap < MIN_MARGIN or other
    return ("unsure" if unsure else "result"), top


def quality(img):
    from PIL import ImageFilter, ImageStat

    if min(img.size) < 224:
        return "Photo too small"
    gray = img.convert("L")
    mean = ImageStat.Stat(gray).mean[0]
    if mean < 40:
        return "Photo too dark"
    if mean > 238:
        return "Photo too bright"
    small = gray.copy()
    small.thumbnail((512, 512))
    edges = small.filter(ImageFilter.FIND_EDGES).crop(
        (2, 2, small.width - 2, small.height - 2)
    )
    if ImageStat.Stat(edges).var[0] < 12:
        return "Photo too blurry"
    return None


def clean(data: bytes):
    from PIL import Image, ImageOps, UnidentifiedImageError

    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Photo too large")
    try:
        img = Image.open(BytesIO(data))
        if img.format not in ("JPEG", "PNG", "WEBP"):
            raise HTTPException(415, "Use a JPEG or PNG photo")
        if img.width * img.height > 32000000:
            raise HTTPException(413, "Use a smaller image, up to 32 megapixels")
        img = ImageOps.exif_transpose(img).convert("RGB")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(415, "Use a JPEG or PNG photo")
    img.thumbnail((1600, 1600))
    return img


def active_model(db, crop):
    return (
        db.query(Item)
        .filter_by(kind="model", state="active")
        .filter(Item.data["crop"].as_string() == crop)
        .first()
    )


_sessions = {}


def infer(model, images):
    import numpy as np
    import onnxruntime as ort

    d = model.data
    path = (MODELS / d["file"]).resolve()
    if MODELS.resolve() not in path.parents or not path.is_file():
        raise HTTPException(503, "Model unavailable")
    session = _sessions.get(model.id)
    if session is None:
        session = _sessions[model.id] = ort.InferenceSession(
            str(path), providers=["CPUExecutionProvider"]
        )
    size = int(d.get("size", 224))
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    total = None
    for img in images:
        x = (np.asarray(img.resize((size, size)), dtype=np.float32) / 255 - mean) / std
        x = x.transpose(2, 0, 1)[None].astype(np.float32)
        out = session.run(None, {session.get_inputs()[0].name: x})[0][0]
        p = softmax([float(v) for v in out], float(d.get("temperature", 1.0)))
        total = p if total is None else [a + b for a, b in zip(total, p)]
    return [v / len(images) for v in total]


def humidity_line(user):
    if not user.farm:
        return None
    try:
        s = sources.summary(user.farm["lat"], user.farm["lon"])
    except HTTPException:
        return None
    rain = sum((d["rain"] or 0) for d in s["days"][:3])
    return {
        "humidity": s["current"].get("relative_humidity_2m"),
        "rain3": round(rain, 1),
        "updated": s["updated"],
    }


def view(db, c, user=None):
    d = c.data
    out = dict(
        id=c.id,
        state=c.state,
        at=c.at,
        **{k: v for k, v in d.items() if k not in ("kbid",)},
    )
    if c.state == "result" and d.get("label"):
        out["guidance"] = (
            rice.advice(d["label"], field_crops.CARDS[d["crop"]]) if d.get("pilot")
            else guidance(db, d["crop"], d["label"])
        )
    if c.state == "answered" and d.get("officer", {}).get("label"):
        out["guidance"] = guidance(db, d["crop"], d["officer"]["label"])
    return out


def pilot_ready(crop="Rice"):
    flag = "RICE_PILOT" if crop == "Rice" else "FIELD_CROP_PILOT"
    return (not prod and crop in field_crops.CARDS and env(flag, "1") == "1"
            and rice.available(PILOT, crop))


@router.get("/doctor/coverage")
def coverage(user=Depends(current), db=Depends(database)):
    models = rows(db,"model").all()
    reserved = {field_crops.canonical(m.data["crop"]) for m in models}
    pilots = [crop for crop in field_crops.CARDS if pilot_ready(crop) and crop not in reserved]
    return {
        "rice_pilot": "Rice" in pilots,
        "pilots": pilots,
        "active": [m.data["crop"] for m in models if m.state=="active"],
    }


@router.post("/doctor/checks")
async def check_make(
    crop: str = Form(min_length=1, max_length=40),
    notes: str = Form("", max_length=500),
    consent: bool = Form(False),
    images: list[UploadFile] = File(...),
    user=Depends(current),
    db=Depends(database),
):
    if not 1 <= len(images) <= 3:
        raise HTTPException(422, "Add 1 to 3 photos")
    crop = crop.strip()
    if not crop:
        raise HTTPException(422, "Enter a crop")
    pics = []
    for f in images:
        img = clean(await f.read(MAX_BYTES + 1))
        bad = quality(img)
        if bad:
            raise HTTPException(422, bad)
        pics.append(img)
    UPLOADS.mkdir(parents=True, exist_ok=True)
    names = []
    for img in pics:
        name = token_urlsafe(18) + ".jpg"
        img.save(UPLOADS / name, "JPEG", quality=88)
        names.append(name)
    data = dict(
        crop=crop,
        notes=notes,
        consent=consent,
        photos=names,
        top3=[],
        label=None,
        reason=None,
        weather=None,  # Fetch optional weather only when recording damage evidence.
        mandal=(user.farm or {}).get("mandal"),
        district=(user.farm or {}).get("district"),
        stage=(user.farm or {}).get("stage"),
    )
    crop = data["crop"] = field_crops.canonical(crop)
    model = active_model(db, crop)
    if not model:
        model = next((m for m in rows(db, "model").filter_by(state="active")
                      if field_crops.canonical(m.data["crop"]).casefold() == crop.casefold()), None)
        if model:
            crop = data["crop"] = model.data["crop"]
    state = "unsure"
    if model:
        try:
            probs = await run_in_threadpool(infer, model, pics)
            if len(probs) != len(model.data["classes"]) or not all(
                0 <= v <= 1 for v in probs
            ):
                raise ValueError("Invalid model output")
            state, top = decide(probs, model.data["classes"])
        except Exception:
            import logging
            logging.getLogger(__name__).warning("Inference failed for model %s", model.id)
            data["reason"] = "model_unavailable"
        else:
            data.update(
                top3=top,
                model=model.data["version"],
                label=top[0]["label"] if state == "result" else None,
                reason="low_confidence" if state == "unsure" else None,
            )
    else:
        registered = any(field_crops.canonical(m.data["crop"]).casefold() == crop.casefold()
                         for m in rows(db, "model"))
        data["reason"] = "not_ready" if registered else "no_model"
        if pilot_ready(crop) and not registered:
            cards = field_crops.CARDS[crop]
            suffix = "-dino-mobile-pilot-2" if rice.refined(PILOT,crop) else "-mobilenet-pilot-1"
            data.update(pilot=True, model=crop.lower()+suffix, reason="low_confidence")
            try:
                probs = await run_in_threadpool(rice.predict, PILOT, pics, crop, cards)
                if probs is not None:
                    state, top = decide(probs, list(cards))
                    if state == "result":
                        data.update(top3=top[:1], label=top[0]["label"], reason=None)
            except Exception:
                import logging
                logging.getLogger(__name__).warning("Pilot inference unavailable for %s", crop)
                data["reason"] = "model_unavailable"
    c = Item(kind="check", owner=user.id, state=state, data=data)
    db.add(c)
    db.commit()
    return view(db, c)


@router.get("/doctor/checks")
def check_list(user=Depends(current), db=Depends(database)):
    return [
        {k: v for k, v in view(db, c).items() if k not in ("guidance",)}
        for c in rows(db, "check").filter_by(owner=user.id).limit(30)
    ]


def can_read_check(c, user):
    return c.owner == user.id or (
        user.role in ("agriculture_officer", "admin")
        and (c.state == "answered" or bool(c.data.get("asked")))
    )


def mine(db, cid, user):
    c = db.get(Item, cid)
    if (
        not c
        or c.kind != "check"
        or not can_read_check(c, user)
    ):
        raise HTTPException(404, "Not found")
    return c


@router.get("/doctor/checks/{cid}")
def check_get(cid: int, user=Depends(current), db=Depends(database)):
    return view(db, mine(db, cid, user))


@router.get("/doctor/images/{name}")
def image(name: str, user=Depends(current), db=Depends(database)):
    if not re.fullmatch(r"[A-Za-z0-9_\-]+\.jpg", name):
        raise HTTPException(404, "Not found")
    c = (
        db.query(Item)
        .filter_by(kind="check")
        .filter(Item.data["photos"].as_string().like(f'%"{name}"%'))
        .first()
    )
    if not c or name not in c.data["photos"] or not can_read_check(c, user):
        raise HTTPException(404, "Not found")
    return FileResponse(
        UPLOADS / name,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=3600"},
    )


class Feedback(Input):
    correct: bool
    label: str = Field(default="", max_length=80)


@router.post("/doctor/checks/{cid}/feedback")
def check_feedback(
    cid: int, data: Feedback, user=Depends(current), db=Depends(database)
):
    c = mine(db, cid, user)
    if c.owner != user.id:
        raise HTTPException(403, "Access denied")
    c.data = {**c.data, "feedback": data.model_dump()}
    if not data.correct and c.state == "result":
        c.state = "unsure"
    db.commit()
    return {"done": True}


@router.post("/doctor/checks/{cid}/officer")
def check_help(cid: int, user=Depends(current), db=Depends(database)):
    c = mine(db, cid, user)
    if c.owner != user.id:
        raise HTTPException(403, "Access denied")
    if c.state == "answered":
        raise HTTPException(409, "Already answered")
    c.state = "review"
    c.data = {**c.data, "asked": stamp()}
    db.commit()
    return {"done": True}


class Evidence(Input):
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)


@router.post("/doctor/checks/{cid}/evidence")
def check_evidence(
    cid: int, data: Evidence, user=Depends(current), db=Depends(database)
):
    c = mine(db, cid, user)
    if c.owner != user.id:
        raise HTTPException(403, "Access denied")
    c.data = {
        **c.data,
        "evidence": {
            **data.model_dump(),
            "recorded": stamp(),
            "weather": humidity_line(user),
        },
    }
    db.commit()
    return view(db, c)


@router.get("/expert/queue")
def queue(user=Depends(writer), db=Depends(database)):
    return [
        {
            k: v
            for k, v in view(db, c).items()
            if k not in ("guidance", "notes") or k == "notes"
        }
        for c in rows(db, "check")
        .filter(Item.state == "review", Item.data["asked"].as_string().isnot(None))
        .limit(100)
    ]


class Answer(Input):
    label: str = Field(min_length=1, max_length=80)
    severity: Literal["Low", "Moderate", "High"]
    note_en: str = Field(default="", max_length=800)
    note_te: str = Field(default="", max_length=800)
    training: bool = False


@router.post("/expert/checks/{cid}/answer")
def check_answer(cid: int, data: Answer, user=Depends(writer), db=Depends(database)):
    c = db.get(Item, cid)
    if not c or c.kind != "check" or c.state != "review" or not c.data.get("asked"):
        raise HTTPException(404, "Already answered")
    c.data = {
        **c.data,
        "officer": {**data.model_dump(), "by": user.name, "at": stamp()},
    }
    c.state = "answered"
    if data.training and c.data.get("consent"):
        db.add(
            Item(
                kind="label",
                owner=None,
                state="verified",
                data=dict(
                    check=c.id,
                    crop=c.data["crop"],
                    label=data.label,
                    photos=c.data["photos"],
                    group=digest(f"{c.owner}:{c.data.get('mandal')}")[:10],
                ),
            )
        )
    audit(db, user, f"Photo check {cid} answered")
    db.commit()
    push_user(
        c.owner,
        "An agriculture officer replied to your crop photo.",
        "మీ పంట ఫోటోకు వ్యవసాయ అధికారి సమాధానం ఇచ్చారు.",
        f"check{cid}",
    )
    return {"done": True}


@router.get("/officer/outbreaks")
def outbreaks(user=Depends(staff), db=Depends(database)):
    since = (datetime.now(timezone.utc) - timedelta(days=14)).isoformat()
    groups_ = {}
    total = 0
    for c in rows(db, "check").filter(Item.at >= since):
        d = c.data
        label = (
            d.get("officer", {}).get("label")
            if c.state == "answered"
            else d.get("label")
            if c.state == "result" and not d.get("pilot")
            else None
        )
        if not label or label in ("healthy", "other", "unclear"):
            continue
        total += 1
        owner = db.get(User, c.owner) if c.owner else None
        lat = owner.farm["lat"] if owner and owner.farm else None
        lon = owner.farm["lon"] if owner and owner.farm else None
        g = groups_.setdefault(
            (label, d.get("district"), d.get("mandal")),
            dict(
                label=label,
                crop=d["crop"],
                district=d.get("district"),
                mandal=d.get("mandal"),
                reports=0,
                farmers=set(),
                lats=[],
                lons=[],
            ),
        )
        g["reports"] += 1
        g["farmers"].add(c.owner)
        if lat is not None:
            g["lats"].append(lat)
            g["lons"].append(lon)
    clusters = []
    for g in groups_.values():
        if len(g["farmers"]) < 3:
            continue
        clusters.append(
            dict(
                label=g["label"],
                crop=g["crop"],
                district=g["district"],
                mandal=g["mandal"],
                reports=g["reports"],
                farmers=len(g["farmers"]),
                lat=sum(g["lats"]) / len(g["lats"]) if g["lats"] else None,
                lon=sum(g["lons"]) / len(g["lons"]) if g["lons"] else None,
            )
        )
    clusters.sort(key=lambda x: -x["reports"])
    names = {}
    for c in clusters:
        k = (
            db.query(Item)
            .filter_by(kind="kb", state="approved")
            .filter(Item.data["label"].as_string() == c["label"])
            .first()
        )
        names[c["label"]] = k.data["name_en"] if k else c["label"].replace("_", " ")
        c["name"] = names[c["label"]]
    most = max(clusters, key=lambda x: x["reports"], default=None)
    return dict(
        reports=total,
        clusters=clusters,
        most=most and most["name"],
        mandal=most and most["mandal"],
        updated=stamp(),
    )


# --------------------------------------------------------------------------- models and dataset
class ModelIn(Input):
    crop: str = Field(min_length=1, max_length=40)
    version: str = Field(min_length=1, max_length=40)
    file: str = Field(
        min_length=3, max_length=200, pattern=r"^[A-Za-z0-9_\-./]+\.onnx$"
    )
    classes: list[str] = Field(min_length=2, max_length=60)
    top1: float = Field(ge=0, le=1)
    ece: float = Field(ge=0, le=1)
    recall: dict[str, float]
    test_counts: dict[str, int]
    temperature: float = Field(default=1.0, gt=0, le=10)
    size: int = Field(default=224, ge=64, le=640)
    dataset: str = Field(default="", max_length=80)


def gate(d):
    reasons = []
    if d["top1"] < GATE:
        reasons.append(f"Accuracy {d['top1']:.2f} is below {GATE:.2f}")
    if d["ece"] >= GATE_ECE:
        reasons.append("Confidence is not calibrated enough")
    for c in d["classes"]:
        if c in ("healthy", "other", "unclear", "background"):
            continue
        if d["test_counts"].get(c, 0) < GATE_COUNT:
            reasons.append(f"{c}: fewer than {GATE_COUNT} field test images")
        if d["recall"].get(c, 0) < GATE_RECALL:
            reasons.append(f"{c}: recall below {GATE_RECALL:.2f}")
    return reasons


@router.get("/admin/models")
def model_list(user=Depends(admin), db=Depends(database)):
    labels = {}
    for l in rows(db, "label"):
        k = f"{l.data['crop']}|{l.data['label']}"
        labels[k] = labels.get(k, 0) + 1
    return dict(
        models=[dict(**show(m), reasons=gate(m.data)) for m in rows(db, "model")],
        labelled=sum(labels.values()),
        per_label=labels,
        queue=rows(db, "check").filter(Item.state == "review", Item.data["asked"].as_string().isnot(None)).count(),
        gate=dict(accuracy=GATE, recall=GATE_RECALL, ece=GATE_ECE, images=GATE_COUNT),
    )


@router.post("/admin/models")
def model_add(data: ModelIn, user=Depends(admin), db=Depends(database)):
    path = (MODELS / data.file).resolve()
    if MODELS.resolve() not in path.parents or not path.is_file():
        raise HTTPException(422, "Model file not found")
    m = Item(kind="model", state="registered", data=data.model_dump())
    db.add(m)
    audit(db, user, f"Model {data.crop} {data.version} registered")
    db.commit()
    return show(m)


@router.post("/admin/models/{mid}/{step}")
def model_step(
    mid: int,
    step: Literal["activate", "deactivate"],
    user=Depends(admin),
    db=Depends(database),
):
    m = db.get(Item, mid)
    if not m or m.kind != "model":
        raise HTTPException(404, "Not found")
    if step == "activate":
        reasons = gate(m.data)
        if reasons:
            raise HTTPException(409, "Release gate not met: " + "; ".join(reasons))
        for o in rows(db, "model").filter(Item.state == "active"):
            if o.data["crop"] == m.data["crop"]:
                o.state = "registered"
        m.state = "active"
    else:
        m.state = "registered"
    _sessions.clear()
    audit(db, user, f"Model {mid} {step}d")
    db.commit()
    return show(m)


@router.post("/admin/dataset/export")
def dataset_export(user=Depends(admin), db=Depends(database)):
    out = UPLOADS.parent / "datasets"
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"manifest-{date.today().isoformat()}.csv"
    with path.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["path", "crop", "label", "group", "source"])
        for l in rows(db, "label"):
            for p in l.data["photos"]:
                w.writerow(
                    [
                        f"uploads/{p}",
                        l.data["crop"],
                        l.data["label"],
                        l.data["group"],
                        "app, consented, officer verified",
                    ]
                )
    return {
        "file": str(path.relative_to(UPLOADS.parent.parent)),
        "rows": sum(len(l.data["photos"]) for l in rows(db, "label")),
    }


# --------------------------------------------------------------------------- calendar
class Task(Input):
    title: str = Field(min_length=1, max_length=120)
    due: date
    sensitive: bool = False


class Step(Input):
    day: int = Field(ge=0, le=400)
    en: str = Field(min_length=1, max_length=120)
    te: str = Field(min_length=1, max_length=160)
    sensitive: bool = False


class Template(Input):
    crop: str = Field(min_length=1, max_length=40)
    steps: list[Step] = Field(min_length=1, max_length=60)


@router.put("/expert/templates")
def template_set(data: Template, user=Depends(writer), db=Depends(database)):
    db.query(Item).filter(
        Item.kind == "template", Item.unique_key == digest("tpl" + data.crop.casefold())
    ).delete()
    db.add(
        Item(
            kind="template",
            unique_key=digest("tpl" + data.crop.casefold()),
            owner=user.id,
            data=data.model_dump(),
        )
    )
    audit(db, user, f"Calendar template {data.crop} saved")
    db.commit()
    return {"done": True}


@router.get("/expert/templates")
def template_list(user=Depends(writer), db=Depends(database)):
    return [show(t) for t in rows(db, "template")]


def rain_soon(user):
    import math
    if not user.farm:
        return None
    try:
        days = sources.summary(user.farm["lat"], user.farm["lon"])["days"][:2]
        rain = [d["rain"] for d in days]
        if len(rain) != 2 or any(r is None or not math.isfinite(r) or r < 0 for r in rain):
            return None
        return round(sum(rain), 1)
    except (HTTPException, KeyError, ValueError, TypeError):
        return None


def materialise(db, user):
    f = user.farm
    if not f:
        return
    tpl = next(
        (
            t
            for t in rows(db, "template")
            if t.data["crop"].casefold() == f["crop"].casefold()
        ),
        None,
    )
    if not tpl:
        return
    start = date.fromisoformat(f["sowing"])
    for i, s in enumerate(tpl.data["steps"]):
        key = digest(f"plan:{user.id}:{tpl.id}:{i}:{f['sowing']}")
        if not db.query(Item).filter_by(unique_key=key).first():
            db.add(
                Item(
                    kind="task",
                    owner=user.id,
                    state="open",
                    unique_key=key,
                    data=dict(
                        title=s["en"],
                        te=s["te"],
                        due=(start + timedelta(days=s["day"])).isoformat(),
                        sensitive=s["sensitive"],
                        plan=True,
                    ),
                )
            )
    db.commit()


@router.get("/calendar")
def calendar(user=Depends(current), db=Depends(database)):
    materialise(db, user)
    tasks = sorted(
        (show(t) for t in rows(db, "task").filter_by(owner=user.id)),
        key=lambda t: t["due"],
    )
    f = user.farm
    day = (datetime.now(timezone(timedelta(hours=5, minutes=30))).date() - date.fromisoformat(f["sowing"])).days if f else None
    return dict(
        tasks=tasks,
        day=day,
        crop=f and f["crop"],
        stage=f and f.get("stage"),
        rain_soon=rain_soon(user),
        has_plan=any(t.get("plan") for t in tasks),
    )


@router.post("/calendar/field-checks")
def field_checks(user=Depends(current), db=Depends(database)):
    if not user.farm:
        raise HTTPException(409, "Set up a farm first")
    today = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
    crop = user.farm["crop"]
    steps = [
        (0, "Inspect leaves and photograph visible damage", "ఆకులను పరిశీలించి నష్టం కనిపిస్తే ఫోటో తీయండి"),
        (2, "Check soil moisture and record rainfall", "నేల తేమ చూసి వర్షపాతం నమోదు చేయండి"),
        (7, "Compare leaf photos and record changes", "ఆకు ఫోటోలు పోల్చి మార్పులు నమోదు చేయండి"),
    ]
    count = rows(db, "task").filter_by(owner=user.id).count()
    added = 0
    for offset, en, te in steps:
        key = digest(f"field-checks:{user.id}:{crop}:{today}:{offset}")
        if db.query(Item).filter_by(unique_key=key).first():
            continue
        if count + added >= 300:
            raise HTTPException(409, "Too many tasks")
        db.add(Item(kind="task", owner=user.id, state="open", unique_key=key, data=dict(
            title=f"{crop} · {en}", te=f"{crop} · {te}", sensitive=False, plan=False,
            due=(today+timedelta(days=offset)).isoformat())))
        added += 1
    db.commit()
    return {"added":added}


@router.post("/calendar")
def task_add(data: Task, user=Depends(current), db=Depends(database)):
    if rows(db, "task").filter_by(owner=user.id).count() >= 300:
        raise HTTPException(409, "Too many tasks")
    t = Item(
        kind="task",
        owner=user.id,
        state="open",
        data=dict(
            title=data.title,
            due=data.due.isoformat(),
            sensitive=data.sensitive,
            plan=False,
        ),
    )
    db.add(t)
    db.commit()
    return show(t)


@router.put("/calendar/{tid}/{state}")
def task_state(
    tid: int,
    state: Literal["open", "done"],
    user=Depends(current),
    db=Depends(database),
):
    t = db.query(Item).filter_by(id=tid, kind="task", owner=user.id).first()
    if not t:
        raise HTTPException(404, "Not found")
    t.state = state
    db.commit()
    return show(t)


@router.delete("/calendar/{tid}")
def task_del(tid: int, user=Depends(current), db=Depends(database)):
    db.query(Item).filter_by(id=tid, kind="task", owner=user.id).delete()
    db.commit()
    return {"done": True}


def reminders():
    soon = {date.today().isoformat(), (date.today() + timedelta(days=1)).isoformat()}
    with Session() as db:
        due = [
            t
            for t in rows(db, "task").filter_by(state="open")
            if t.data["due"] in soon and not t.data.get("reminded") == t.data["due"]
        ]
        for t in due:
            t.data = {**t.data, "reminded": t.data["due"]}
        db.commit()
        pairs = [(t.owner, t.data) for t in due]
    for uid, d in pairs:
        push_user(
            uid,
            f"Farm task due {d['due']}: {d['title']}",
            f"పని గడువు {d['due']}: {d.get('te') or d['title']}",
            "task",
        )


# --------------------------------------------------------------------------- ledger
class Entry(Input):
    kind: Literal["income", "expense"]
    amount: float = Field(gt=0, lt=100_000_000)
    category: str = Field(default="", max_length=60)
    day: date
    note: str = Field(default="", max_length=200)


class Acres(Input):
    acres: float = Field(gt=0, lt=100000)


@router.get("/ledger")
def ledger(user=Depends(current), db=Depends(database)):
    es = [show(e) for e in rows(db, "ledger").filter_by(owner=user.id)]
    start = user.farm and user.farm["sowing"]
    season = [e for e in es if not start or e["day"] >= start]
    income = sum(e["amount"] for e in season if e["kind"] == "income")
    expense = sum(e["amount"] for e in season if e["kind"] == "expense")
    months = {}
    for e in season:
        if e["kind"] == "expense":
            months[e["day"][:7]] = months.get(e["day"][:7], 0) + e["amount"]
    s = one(db, "ledgerset", user.id)
    acres = s.data["acres"] if s else None
    return dict(
        entries=es[:200],
        income=income,
        expense=expense,
        profit=income - expense,
        acres=acres,
        per_acre=round((income - expense) / acres) if acres else None,
        months=[dict(month=k, amount=v) for k, v in sorted(months.items())],
        since=start,
    )


@router.post("/ledger")
def ledger_add(data: Entry, user=Depends(current), db=Depends(database)):
    if rows(db, "ledger").filter_by(owner=user.id).count() >= 5000:
        raise HTTPException(409, "Too many entries")
    e = Item(
        kind="ledger",
        owner=user.id,
        data=dict(
            kind=data.kind,
            amount=data.amount,
            category=data.category,
            day=data.day.isoformat(),
            note=data.note,
        ),
    )
    db.add(e)
    db.commit()
    return show(e)


@router.delete("/ledger/{eid}")
def ledger_del(eid: int, user=Depends(current), db=Depends(database)):
    db.query(Item).filter_by(id=eid, kind="ledger", owner=user.id).delete()
    db.commit()
    return {"done": True}


@router.put("/ledger/acres")
def ledger_acres(data: Acres, user=Depends(current), db=Depends(database)):
    s = one(db, "ledgerset", user.id) or Item(kind="ledgerset", owner=user.id, data={})
    s.data = {"acres": data.acres}
    db.add(s)
    db.commit()
    return s.data


@router.get("/ledger/export")
def ledger_export(user=Depends(current), db=Depends(database)):
    buf = StringIO()
    w = csv.writer(buf)
    w.writerow(["date", "type", "category", "amount", "note"])
    for e in rows(db, "ledger").filter_by(owner=user.id):
        d = e.data
        w.writerow(
            [
                d["day"],
                d["kind"],
                d["category"],
                d["amount"],
                re.sub(r"^[=+\-@]", "'", d["note"]),
            ]
        )
    return PlainTextResponse(
        buf.getvalue(),
        headers={"Content-Disposition": "attachment; filename=vignan-ledger.csv"},
        media_type="text/csv",
    )


# --------------------------------------------------------------------------- schemes
SCHEMES = [
    dict(
        name_en="PM-KISAN income support",
        name_te="పీఎం-కిసాన్ ఆదాయ మద్దతు",
        summary_en="Income support for eligible farmer families. Check the rules and your status on the official site.",
        summary_te="అర్హులైన రైతు కుటుంబాలకు ఆదాయ మద్దతు. నియమాలు, స్థితి అధికారిక సైట్‌లో చూడండి.",
        tag="income",
        url="https://pmkisan.gov.in",
        verified="",
    ),
    dict(
        name_en="PM Fasal Bima Yojana (crop insurance)",
        name_te="పీఎం ఫసల్ బీమా యోజన (పంట బీమా)",
        summary_en="Insurance for crop loss from natural causes. Enrolment has cut-off dates each season.",
        summary_te="ప్రకృతి కారణాల వల్ల పంట నష్టానికి బీమా. ప్రతి సీజన్‌కు చివరి తేదీలు ఉంటాయి.",
        tag="insurance",
        url="https://pmfby.gov.in",
        verified="",
    ),
    dict(
        name_en="Soil Health Card",
        name_te="భూసార కార్డు",
        summary_en="A soil test report with crop-wise nutrient advice. Ask your agriculture officer.",
        summary_te="పంటల వారీ పోషక సూచనలతో భూసార పరీక్ష నివేదిక. వ్యవసాయ అధికారిని అడగండి.",
        tag="soil",
        url="https://soilhealth.dac.gov.in",
        verified="",
    ),
    dict(
        name_en="Kisan Credit Card",
        name_te="కిసాన్ క్రెడిట్ కార్డు",
        summary_en="Farm credit through banks. Ask your bank or agriculture officer about the current rules.",
        summary_te="బ్యాంకుల ద్వారా వ్యవసాయ రుణం. ప్రస్తుత నియమాలను బ్యాంకు లేదా వ్యవసాయ అధికారిని అడగండి.",
        tag="credit",
        url="",
        verified="",
    ),
]


class Scheme(Input):
    name_en: str = Field(min_length=2, max_length=120)
    name_te: str = Field(min_length=2, max_length=160)
    summary_en: str = Field(min_length=2, max_length=400)
    summary_te: str = Field(min_length=2, max_length=500)
    tag: Literal["income", "insurance", "soil", "credit", "subsidy", "other"]
    url: str = Field(default="", pattern=r"^(https://[^\s]+)?$")
    verified: str = Field(default="", max_length=20)


@router.get("/schemes")
def scheme_list(user=Depends(current), db=Depends(database)):
    return [show(s) for s in rows(db, "scheme").all()[::-1]]


@router.post("/expert/schemes")
def scheme_add(data: Scheme, user=Depends(writer), db=Depends(database)):
    s = Item(kind="scheme", state="on", data=data.model_dump())
    db.add(s)
    audit(db, user, "Scheme added")
    db.commit()
    return show(s)


@router.put("/expert/schemes/{sid}")
def scheme_edit(sid: int, data: Scheme, user=Depends(writer), db=Depends(database)):
    s = db.get(Item, sid)
    if not s or s.kind != "scheme":
        raise HTTPException(404, "Not found")
    s.data = data.model_dump()
    audit(db, user, f"Scheme {sid} edited")
    db.commit()
    return show(s)


@router.delete("/expert/schemes/{sid}")
def scheme_del(sid: int, user=Depends(writer), db=Depends(database)):
    db.query(Item).filter_by(id=sid, kind="scheme").delete()
    audit(db, user, f"Scheme {sid} removed")
    db.commit()
    return {"done": True}


# --------------------------------------------------------------------------- weather disease risk
def disease_risk():
    """Rule-based advisory drafts. Officers approve before farmers see them."""
    with Session() as db:
        entries = [
            k.data
            for k in rows(db, "kb").filter_by(state="approved")
            if k.data.get("humidity_min") is not None
            or k.data.get("rain_mm") is not None
        ]
        farms = [u.farm for u in groups(db)]
    for kb in entries:
        seen = set()
        for farm in farms:
            if farm["crop"].casefold() != kb["crop"].casefold():
                continue
            place = (farm["district"], farm["mandal"])
            if place in seen:
                continue
            seen.add(place)
            try:
                s = sources.summary(farm["lat"], farm["lon"])
            except HTTPException:
                continue
            rain = sum((d["rain"] or 0) for d in s["days"][:3])
            hum = s["current"].get("relative_humidity_2m")
            ok = (
                kb.get("humidity_min") is None or (hum or 0) >= kb["humidity_min"]
            ) and (kb.get("rain_mm") is None or rain >= kb["rain_mm"])
            if not ok:
                continue
            now = datetime.now(timezone.utc)
            key = digest(f"disease:{kb['label']}:{place}:{now.date()}")
            with Session() as db:
                db.add(
                    Item(
                        kind="alert",
                        state="pending",
                        unique_key=key,
                        data=dict(
                            district=place[0],
                            mandals=[place[1]],
                            kind="disease",
                            severity="Advisory",
                            until=(now + timedelta(days=2)).isoformat(),
                            source="Disease risk rules",
                            en=f"Humid, rainy days ahead. {kb['name_en']} risk is higher for {kb['crop']}.",
                            te=f"తేమ, వర్షం రానున్నాయి. {kb['crop']}కు {kb.get('name_te') or kb['name_en']} ప్రమాదం ఎక్కువ.",
                            action="Check your field and see Crop Doctor if you notice symptoms.",
                            actionTe="మీ పొలం చూడండి, లక్షణాలు కనిపిస్తే Crop Doctor వాడండి.",
                        ),
                    )
                )
                try:
                    db.commit()
                except Exception:
                    db.rollback()


# --------------------------------------------------------------------------- account
def erase(db, user):
    for c in rows(db, "check").filter_by(owner=user.id):
        for p in c.data.get("photos", []):
            (UPLOADS / p).unlink(missing_ok=True)
        db.query(Item).filter_by(kind="label").filter(
            Item.data["check"].as_integer() == c.id
        ).delete(synchronize_session=False)
    db.query(Item).filter(
        Item.owner == user.id,
        Item.kind.in_(
            ["check", "ledger", "ledgerset", "task", "pricealert", "notice", "prefs"]
        ),
    ).delete(synchronize_session=False)


class Erase(Input):
    confirm: Literal["DELETE"]
    password: str = Field(default="", max_length=256)
    reason: str = Field(default="", max_length=200)


def remove(db, user, response=None):
    if user.role == "admin" and db.query(User).filter_by(role="admin").count() == 1:
        raise HTTPException(409, "Assign another administrator first")
    erase(db, user)
    for model in (Receipt, Ticket):
        db.query(model).filter_by(uid=user.id).delete()
    owned = db.query(Item).filter_by(owner=user.id)
    owned.filter(Item.kind.in_(["feedback", "request", "push"])).delete(
        synchronize_session=False
    )
    owned.update({"owner": None})
    db.delete(user)
    db.commit()
    if response is not None:
        response.delete_cookie("v2")


@router.post("/account/delete")
def account_delete(
    data: Erase, response: Response, user=Depends(current), db=Depends(database)
):
    if user.password:
        try:
            hasher.verify(user.password, data.password)
        except VerificationError:
            raise HTTPException(403, "Check your email and password")
    if data.reason:
        db.add(Item(kind="exitnote", data={"reason": data.reason, "at": stamp()}))
    remove(db, user, response)
    return {"done": True}


@router.get("/account/export")
def account_export(user=Depends(current), db=Depends(database)):
    kinds = ["check", "ledger", "task", "pricealert", "prefs", "ledgerset"]
    data = {k: [show(r) for r in rows(db, k).filter_by(owner=user.id)] for k in kinds}
    for c in data["check"]:
        c.pop("photos", None)
    return {
        "account": dict(
            name=user.name, email=user.email, role=user.role, farm=user.farm
        ),
        "exported": stamp(),
        **data,
    }


class DeleteRequest(Input):
    email: EmailStr


@router.post("/delete-request")
def delete_request(data: DeleteRequest, tasks: BackgroundTasks, db=Depends(database)):
    import auth

    if not all(env("SMTP_" + s) for s in ("HOST", "USER", "PASSWORD")):
        raise HTTPException(503, "Email service unavailable")
    user = db.query(User).filter_by(email=data.email.lower()).first()
    if user:
        db.query(Ticket).filter_by(uid=user.id, purpose="erase").delete()
        token = auth.issue(db, user.id, "erase", 86400)
        db.commit()
        tasks.add_task(erase_mail, user.email, token)
    return {"done": True}


def erase_mail(address, token):
    import smtplib, ssl
    from email.message import EmailMessage

    mail = EmailMessage()
    mail["Subject"] = "Vignan AI | Confirm account deletion / ఖాతా తొలగింపు నిర్ధారణ"
    mail["From"] = env("SMTP_USER")
    mail["To"] = address
    mail.set_content(
        "Open within 24 hours to confirm deleting your Vignan AI account and data.\n24 గంటల్లో తెరిచి మీ Vignan AI ఖాతా, సమాచారం తొలగింపును నిర్ధారించండి.\n"
        + origins[0]
        + "/delete-account#"
        + token
    )
    try:
        with smtplib.SMTP(
            env("SMTP_HOST"), int(env("SMTP_PORT") or 587), timeout=8
        ) as c:
            c.starttls(context=ssl.create_default_context())
            c.login(env("SMTP_USER"), env("SMTP_PASSWORD"))
            c.send_message(mail)
    except OSError:
        pass


class Confirm(Input):
    token: str = Field(min_length=10, max_length=200)


@router.post("/delete-confirm")
def delete_confirm(data: Confirm, db=Depends(database)):
    import auth

    uid = auth.consume(db, data.token, "erase")
    user = db.get(User, uid)
    if user:
        remove(db, user)
    return {"done": True}
