import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from main import app, attempts
from core import User, Base, database
from sources import rank


@pytest.fixture
def sessions():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)

    def override():
        with factory() as db:
            yield db

    app.dependency_overrides[database] = override
    attempts.clear()
    yield factory
    app.dependency_overrides.clear()
    engine.dispose()


def account(factory, name, role="farmer"):
    c = TestClient(app, headers={"X-Vignan": "1"})
    res = c.post(
        "/api/signup",
        json={
            "email": name + "@example.com",
            "name": name,
            "password": "testing-strong",
        },
    )
    assert res.status_code == 200
    assert res.json()["role"] == "farmer"
    with factory() as db:
        db.get(User, res.json()["id"]).role = role
        db.commit()
    return c


farm = dict(
    lat=16.5,
    lon=80.6,
    district="District",
    mandal="North",
    village="Test",
    crop="Rice",
    stage="mid",
    soil="Clay",
    water="Canal",
    sowing="2026-01-01",
)
draft = dict(
    district="District",
    mandals=["North"],
    kind="flood",
    severity="Warning",
    until="2099-01-01T00:00:00Z",
    en="Test",
    te="పరీక్ష",
    action="Test action",
    actionTe="పరీక్ష",
)


def test_authorization_and_delivery(sessions):
    farmer = account(sessions, "farmer")
    other = account(sessions, "other")
    officer = account(sessions, "officer", "disaster_officer")
    assert farmer.put("/api/farm", json=farm).status_code == 200
    assert other.put("/api/farm", json={**farm, "district": "Other"}).status_code == 200
    assert farmer.get("/api/admin").status_code == 403
    assert farmer.post("/api/alerts", json=draft).status_code == 403
    aid = officer.post("/api/alerts", json=draft).json()["id"]
    assert officer.post("/api/alerts", json=draft).status_code == 409
    assert not farmer.get("/api/alerts").json()
    assert officer.post(f"/api/decide/{aid}", json={"approve": True}).status_code == 200
    assert officer.post(f"/api/decide/{aid}", json={"approve": True}).status_code == 409
    assert farmer.get("/api/alerts").json()[0]["te"] == "పరీక్ష"
    assert other.get("/api/alerts").json() == []
    assert other.post(f"/api/alerts/{aid}/ack").status_code == 404
    for _ in range(2):
        assert farmer.post(f"/api/alerts/{aid}/ack").status_code == 200
    report = officer.get("/api/officer").json()
    assert report["delivered"] == report["ack"] == 1
    assert farmer.delete("/api/account").status_code == 200
    assert farmer.get("/api/me").status_code == 401


def test_auth(sessions):
    c = account(sessions, "member")
    assert c.put("/api/farm", json={**farm, "lat": 99}).status_code == 422
    assert (
        c.post("/api/logout", headers={"Origin": "https://invalid.example"}).status_code
        == 403
    )
    assert c.post("/api/logout").status_code == 200
    assert c.get("/api/me").status_code == 401
    assert (
        c.post(
            "/api/signin",
            json={"email": "member@example.com", "password": "testing-strong"},
        ).status_code
        == 200
    )


def test_review(sessions):
    f = account(sessions, "farmer")
    admin = account(sessions, "admin", "admin")
    assert f.put("/api/farm", json=farm).is_success
    assert f.post("/api/review").is_success
    rid = admin.get("/api/officer").json()["reviews"][0]["id"]
    advice = dict(
        crop="Rice",
        en="Test",
        te="Test",
        reason="Fixture",
        risks="Fixture",
        source="Fixture",
        confidence="Low",
    )
    assert f.post(f"/api/review/{rid}", json=advice).status_code == 403
    assert admin.post(f"/api/review/{rid}", json=advice).is_success
    assert f.get("/api/advice").json()[0]["source"] == "Fixture"
    assert admin.get("/api/admin").status_code == 200


def test_ranking():
    assert rank(None, [5] * 30) is None
    assert rank(5, [1] * 5) is None
    assert rank(0, [0] * 30) == 0


def test_push_isolated_delivery(sessions, monkeypatch):
    import service
    import pywebpush
    from requests.exceptions import Timeout
    from base64 import urlsafe_b64encode
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

    monkeypatch.setattr(service, "Session", sessions)
    monkeypatch.setattr(service, "push_enabled", lambda: True)
    calls = []

    def send(**kwargs):
        calls.append(kwargs["subscription_info"]["endpoint"])
        if len(calls) == 1:
            raise Timeout()

    monkeypatch.setattr(pywebpush, "webpush", send)
    farmer = account(sessions, "pushfarmer")
    farmer.put("/api/farm", json=farm)
    officer = account(sessions, "sender", "disaster_officer")
    point = ec.generate_private_key(ec.SECP256R1()).public_key().public_bytes(
        Encoding.X962, PublicFormat.UncompressedPoint
    )
    sub = dict(endpoint="https://fcm.googleapis.com/test/1", lang="te",
               auth="A"*22, p256dh=urlsafe_b64encode(point).decode().rstrip("="))
    assert farmer.post("/api/push", json={**sub,"p256dh":"A"*87}).status_code == 422
    assert farmer.post("/api/push", json={**sub,"endpoint":"https://example.com/test"}).status_code == 422
    assert farmer.post("/api/push", json=sub).status_code == 200
    assert farmer.post("/api/push", json={**sub,"endpoint":sub["endpoint"]+"2"}).status_code == 200
    aid = officer.post("/api/alerts", json=draft).json()["id"]
    assert not calls
    assert officer.post(f"/api/decide/{aid}", json={"approve": True}).status_code == 200
    assert len(calls) == 2
    assert officer.get("/api/officer").json()["pushAccepted"] == 1


def test_push_setup(tmp_path, monkeypatch):
    from pathlib import Path
    from dotenv import dotenv_values
    from py_vapid import Vapid
    from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

    monkeypatch.syspath_prepend(str(Path(__file__).resolve().parents[1] / "scripts"))
    from setup_push import configure, encode

    for name in ("PRIVATE_KEY", "PUBLIC_KEY", "SUBJECT"):
        monkeypatch.delenv("VAPID_" + name, raising=False)
    root = tmp_path / "v2"
    root.mkdir()
    configure(root, "operator@example.com")
    values = dotenv_values(root / ".env")
    key = Vapid.from_string(values["VAPID_PRIVATE_KEY"])
    assert encode(key.public_key.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)) == values["VAPID_PUBLIC_KEY"]
    assert values["VAPID_SUBJECT"] == "mailto:operator@example.com"
    with pytest.raises(ValueError):
        configure(root, "operator@example.com")
    assert dotenv_values(root / ".env") == values


def test_google_oauth_flow(sessions, monkeypatch):
    import auth

    monkeypatch.setattr(auth, "google_id", "test-client-id")
    monkeypatch.setattr(auth, "google_secret", "test-client-secret")
    monkeypatch.setattr(
        auth, "google_redirect", "http://127.0.0.1:3000/api/google/callback"
    )
    c = TestClient(app, headers={"X-Vignan": "1"})

    ch = c.post("/api/challenge")
    assert ch.status_code == 200
    assert ch.json()["client_id"] == "test-client-id"
    assert ch.json()["oauth"] is True

    login = c.get("/api/google/login?next=/weather", follow_redirects=False)
    assert login.status_code == 302
    loc = login.headers["location"]
    assert "https://accounts.google.com/o/oauth2/auth" in loc
    assert "client_id=test-client-id" in loc
    from urllib.parse import parse_qs, urlparse

    qs = parse_qs(urlparse(loc).query)
    state = qs["state"][0]
    nonce = qs["nonce"][0]

    class TokenResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {"id_token": "fake-id-token"}

    monkeypatch.setattr(auth.requests, "post", lambda *a, **kw: TokenResp())
    monkeypatch.setattr(
        auth,
        "_verify_google_id_token",
        lambda token, cid, n: (
            {"sub": "google-sub-1", "name": "Google Farmer", "nonce": n},
            "googlefarmer@example.com",
        ),
    )

    cb = c.get(
        f"/api/google/callback?code=authcode&state={state}",
        follow_redirects=False,
    )
    assert cb.status_code == 302
    assert cb.headers["location"] == "/onboarding?next=/weather"
    me = c.get("/api/me")
    assert me.status_code == 200
    assert me.json()["email"] == "googlefarmer@example.com"
    assert c.post("/api/logout").status_code == 200

    # GIS popup /api/google endpoint also signs in existing Google-linked user
    ch2 = c.post("/api/challenge")
    g_res = c.post("/api/google", json={"credential": "fake-id-token"})
    assert g_res.status_code == 200
    assert g_res.json()["email"] == "googlefarmer@example.com"
