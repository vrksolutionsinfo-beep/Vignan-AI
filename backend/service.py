from core import (
    User,
    Ticket,
    Item,
    Receipt,
    Session,
    stamp,
    public,
    staff,
    admin,
    current,
    database,
    audit,
    roles,
    env,
    digest,
)
from sources import health
from fastapi import APIRouter, Depends, HTTPException, Response, BackgroundTasks
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, ConfigDict, Field, AwareDatetime
from typing import Literal
from datetime import date, timezone, datetime
import json, io, csv
from base64 import urlsafe_b64decode
from cryptography.hazmat.primitives.asymmetric import ec
from requests.exceptions import RequestException
from urllib.parse import urlsplit

router = APIRouter(prefix="/api")


class Input(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_max_length=160
    )


class Farm(Input):
    district: str = Field(min_length=1)
    mandal: str = Field(min_length=1)
    village: str = Field(min_length=1)
    crop: str = Field(min_length=1)
    stage: str = ""
    soil: str = Field(min_length=1)
    water: str = Field(min_length=1)
    sowing: date
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


@router.put("/farm")
def save(farm: Farm, user=Depends(current), db=Depends(database)):
    user.farm = {**farm.model_dump(mode="json"), "updated": stamp()}
    db.commit()
    return public(user)


class Profile(Input):
    name: str = Field(min_length=1, max_length=100)
    village: str = ""


@router.put("/profile")
def profile(data: Profile, user=Depends(current), db=Depends(database)):
    user.name = data.name
    if user.farm and data.village:
        user.farm = {**user.farm, "village": data.village, "updated": stamp()}
    db.commit()
    return public(user)


@router.delete("/account")
def delete(response: Response, user=Depends(current), db=Depends(database)):
    import growth

    growth.remove(db, user, response)
    return {"done": True}


def show(row):
    return dict(id=row.id, state=row.state, at=row.at, **row.data)


def rows(db, kind):
    return db.query(Item).filter_by(kind=kind).order_by(Item.id.desc())


def groups(db):
    return [u for u in db.query(User).filter_by(role="farmer") if u.farm]


def recipients(db, data):
    return [
        u.id
        for u in groups(db)
        if u.farm["district"].casefold() == data["district"].casefold()
        and u.farm["mandal"].casefold() in {m.casefold() for m in data["mandals"]}
    ]


class Alert(Input):
    kind: Literal["heavy_rain", "flood", "cyclone", "heat", "dry_spell", "irrigation", "disease"]
    severity: Literal["Advisory", "Warning", "Danger"]
    district: str = Field(min_length=1)
    mandals: list[str] = Field(min_length=1, max_length=100)
    until: AwareDatetime
    en: str = Field(min_length=1, max_length=1200)
    te: str = Field(min_length=1, max_length=1200)
    action: str = Field(min_length=1, max_length=1200)
    actionTe: str = Field(min_length=1, max_length=1200)


@router.post("/alerts")
def compose(data: Alert, user=Depends(staff), db=Depends(database)):
    if data.until <= datetime.now(timezone.utc):
        raise HTTPException(422, "Choose a future expiry")
    values = data.model_dump(mode="json")
    values.update(
        until=data.until.astimezone(timezone.utc).isoformat(),
        mandals=sorted(set(data.mandals)),
        source="Officer advisory",
    )
    if not recipients(db, values):
        raise HTTPException(422, "No matching farms")
    key = digest(json.dumps(values, sort_keys=True))
    item = Item(
        kind="alert", owner=user.id, state="pending", unique_key=key, data=values
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Already submitted")
    return show(item)


def push_enabled():
    return all(env("VAPID_" + k) for k in ("PRIVATE_KEY", "PUBLIC_KEY", "SUBJECT"))


@router.get("/push")
def push_status(user=Depends(current), db=Depends(database)):
    return {
        "key": env("VAPID_PUBLIC_KEY") if push_enabled() else None,
        "enabled": bool(rows(db, "push").filter_by(owner=user.id).first()),
    }


class Push(Input):
    endpoint: str = Field(max_length=2048)
    auth: str = Field(pattern=r"^[a-zA-Z0-9_-]{22}$")
    p256dh: str = Field(pattern=r"^[a-zA-Z0-9_-]{87}$")
    lang: Literal["en", "te"]


@router.post("/push")
def subscribe(data: Push, user=Depends(current), db=Depends(database)):
    try:
        u = urlsplit(data.endpoint)
        if (u.port not in (None, 443) or u.username is not None or u.fragment
                or not u.path.strip("/") or any(c.isspace() for c in data.endpoint)):
            raise ValueError
        point = urlsafe_b64decode(data.p256dh + "=")
        if point[0] != 4:
            raise ValueError
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), point)
    except ValueError:
        raise HTTPException(422, "Invalid push subscription") from None
    host = u.hostname or ""
    if (
        not push_enabled()
        or u.scheme != "https"
        or not (
            host
            in (
                "fcm.googleapis.com",
                "updates.push.services.mozilla.com",
                "web.push.apple.com",
            )
            or host.endswith(".notify.windows.com")
        )
    ):
        raise HTTPException(422, "Unsupported push endpoint")
    key = digest(data.endpoint)
    row = db.query(Item).filter_by(unique_key=key).first() or Item(
        unique_key=key, kind="push"
    )
    row.owner = user.id
    row.data = data.model_dump()
    db.add(row)
    db.commit()
    return {"done": True}


@router.delete("/push")
def unsubscribe(user=Depends(current), db=Depends(database)):
    db.query(Item).filter_by(owner=user.id, kind="push").delete()
    db.commit()
    return {"done": True}


def send_push(aid):
    from pywebpush import webpush, WebPushException

    with Session() as db:
        for row in rows(db, "push").filter(
            Item.owner.in_(db.query(Receipt.uid).filter_by(aid=aid))
        ):
            s = row.data
            try:
                webpush(
                    subscription_info={
                        "endpoint": s["endpoint"],
                        "keys": {"auth": s["auth"], "p256dh": s["p256dh"]},
                    },
                    data=json.dumps(
                        {
                            "id": aid,
                            "text": "మీ ప్రాంతానికి కొత్త సూచన"
                            if s["lang"] == "te"
                            else "New advisory for your area",
                        }
                    ),
                    vapid_private_key=env("VAPID_PRIVATE_KEY"),
                    vapid_claims={"sub": env("VAPID_SUBJECT")},
                    timeout=6,
                )
                receipt = db.get(Receipt, (row.owner, aid))
                if receipt:
                    receipt.pushed = stamp()
            except WebPushException as e:
                if e.response is not None and e.response.status_code in (404, 410):
                    db.delete(row)
            except (RequestException, ValueError):
                # Retain this subscription on transient failures. Other devices
                # must still receive their independent delivery attempts.
                continue
            db.commit()


class Decision(Input):
    approve: bool
    note: str = ""


@router.post("/decide/{aid}")
def decide(
    aid: int,
    data: Decision,
    tasks: BackgroundTasks,
    user=Depends(staff),
    db=Depends(database),
):
    item = db.get(Item, aid)
    if not item or item.kind != "alert" or item.data["until"] <= stamp():
        raise HTTPException(404, "Draft unavailable")
    state = "approved" if data.approve else "rejected"
    if (
        db.query(Item)
        .filter_by(id=aid, state="pending")
        .update(
            {
                "state": state,
                "data": {**item.data, "note": data.note, "issued": stamp()},
            }
        )
        != 1
    ):
        raise HTTPException(409, "Already reviewed")
    if data.approve:
        targets=recipients(db,item.data)
        item.data={**item.data,"audience":len(targets)}
        db.add_all(Receipt(uid=uid,aid=aid) for uid in targets)
    audit(db, user, f"Alert {aid} {state} {data.note}")
    db.commit()
    if data.approve and push_enabled():
        tasks.add_task(send_push, aid)
    return {"state": state}


@router.get("/alerts")
def alerts(user=Depends(current), db=Depends(database)):
    return [
        dict(**show(a), ack=r.acknowledged, opened=r.opened)
        for a, r in db.query(Item, Receipt)
        .join(Receipt, Receipt.aid == Item.id)
        .filter(Receipt.uid == user.id)
        .order_by(Item.id.desc())
    ]


@router.post("/alerts/{aid}/{event}")
def respond(
    aid: int, event: Literal["ack", "read"], user=Depends(current), db=Depends(database)
):
    r = db.get(Receipt, (user.id, aid))
    if not r:
        raise HTTPException(404, "Alert unavailable")
    r.opened = r.opened or stamp()
    if event == "ack":
        r.acknowledged = r.acknowledged or stamp()
    db.commit()
    return {"done": True}


@router.get("/officer")
def report(user=Depends(staff), db=Depends(database)):
    areas = {}
    for u in groups(db):
        f = u.farm
        areas.setdefault((f["district"], f["mandal"]), []).append(f)
    result = [
        dict(
            district=d,
            mandal=m,
            count=len(fs),
            lat=round(sum(f["lat"] for f in fs) / len(fs), 2),
            lon=round(sum(f["lon"] for f in fs) / len(fs), 2),
        )
        for (d, m), fs in areas.items()
    ]
    items = [
        dict(**show(a), target=len(recipients(db, a.data))) for a in rows(db, "alert")
    ]
    active = [
        a["id"] for a in items if a["state"] == "approved" and a["until"] > stamp()
    ]
    query = db.query(Receipt).filter(Receipt.aid.in_(active))
    return dict(
        areas=result,
        alerts=items,
        target=sum(a.get('audience',a['target']) for a in items if a['id'] in active),
        delivered=query.count(),
        pushAccepted=query.filter(Receipt.pushed.isnot(None)).count(),
        affected=query.with_entities(Receipt.uid).distinct().count(),
        opened=query.filter(Receipt.opened.isnot(None)).count(),
        ack=query.filter(Receipt.acknowledged.isnot(None)).count(),
        reviews=[show(r) for r in rows(db, "request").filter_by(state="pending")],
        updated=stamp(),
    )


@router.get("/export")
def export(user=Depends(staff), db=Depends(database)):
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["District", "Mandal", "Farmers"])
    for row in report(user, db)["areas"]:
        writer.writerow(
            [
                ("'" + s if s.lstrip().startswith(("=", "+", "-", "@")) else s)
                for s in [row["district"], row["mandal"]]
            ]
            + [row["count"]]
        )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=mandals.csv"},
    )


@router.get("/admin")
def administration(user=Depends(admin), db=Depends(database)):
    return dict(
        users=[
            dict(id=u.id, name=u.name, role=u.role, email=u.email)
            for u in db.query(User)
        ],
        logs=[show(r) for r in rows(db, "log").limit(100)],
        sources=[
            health.get(n, dict(source=n, error="No successful sync"))
            for n in (
                "OpenWeather",
                "Open-Meteo",
                "GloFAS",
                "NOAA IBTrACS",
                "MapTiler",
                "Copernicus",
                "NASA FIRMS",
                "watsonx",
                "IMD",
            )
        ],
    )


@router.put("/roles/{uid}")
def change(uid: int, role: str, user=Depends(admin), db=Depends(database)):
    target = db.get(User, uid)
    if not target or role not in roles or uid == user.id:
        raise HTTPException(422, "Invalid role change")
    target.role = role
    audit(db, user, f"User {uid} assigned {role}")
    db.commit()
    return {"done": True}
