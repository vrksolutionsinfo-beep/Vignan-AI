import random
from io import BytesIO
import pytest
from datetime import date
from fastapi.testclient import TestClient
from PIL import Image
import growth
from main import app
from core import Item, User
from test_app import sessions, account, farm  # noqa: F401,F811


@pytest.fixture
def env(sessions, monkeypatch, tmp_path):
    monkeypatch.setattr(growth, "Session", sessions)
    monkeypatch.setenv("RICE_PILOT", "0")
    monkeypatch.setattr(growth, "UPLOADS", tmp_path / "uploads")
    monkeypatch.setattr(growth, "MODELS", tmp_path / "models")
    (tmp_path / "models").mkdir()
    return sessions


def photo(kind="ok"):
    r = random.Random(3)
    if kind == "dark":
        img = Image.new("RGB", (300, 300), (4, 4, 4))
    elif kind == "flat":
        img = Image.new("RGB", (300, 300), (128, 128, 128))
    elif kind == "small":
        img = Image.new("RGB", (100, 100), (90, 120, 60))
    else:
        img = Image.new("RGB", (300, 300))
        img.putdata(
            [
                (r.randrange(60, 200), r.randrange(80, 220), r.randrange(30, 150))
                for _ in range(90000)
            ]
        )
    out = BytesIO()
    img.save(out, "JPEG")
    return out.getvalue()


def check(c, kind="ok", consent="true", crop="Rice"):
    return c.post(
        "/api/doctor/checks",
        data={"crop": crop, "consent": consent},
        files=[("images", ("a.jpg", photo(kind), "image/jpeg"))],
    )


def farmer(env, name="amy"):
    c = account(env, name)
    assert c.put("/api/farm", json=farm).status_code == 200
    return c


def test_decide_rules():
    assert growth.decide([0.9, 0.05, 0.05], ["a", "b", "c"])[0] == "result"
    assert growth.decide([0.5, 0.3, 0.2], ["a", "b", "c"])[0] == "unsure"
    assert growth.decide([0.62, 0.55 - 0.0, 0.0], ["a", "b", "c"])[0] == "unsure"
    assert growth.decide([0.9, 0.05, 0.05], ["other", "b", "c"])[0] == "unsure"


def test_promos_public_and_admin_only(env):
    growth.seed()
    assert len(TestClient(app).get("/api/promos").json()) == 3
    f = farmer(env)
    assert f.get("/api/admin/promos").status_code == 403
    a = account(env, "boss", "admin")
    body = dict(
        title_en="Sale",
        title_te="అమ్మకం",
        body_en="Offer",
        body_te="ఆఫర్",
        cta_en="Go",
        cta_te="వెళ్లండి",
        url="/market",
        sponsor="Seed Co",
    )
    assert a.post("/api/admin/promos", json=body).status_code == 200
    assert (
        a.post(
            "/api/admin/promos", json={**body, "url": "javascript:alert(1)"}
        ).status_code
        == 422
    )
    shown = TestClient(app).get("/api/promos").json()
    assert any(p["sponsor"] == "Seed Co" for p in shown)
    assert all("clicks" not in p for p in shown)


def test_market_flow_and_alert(env):
    f = farmer(env)
    assert f.get("/api/market/commodities").json()["items"] == []
    admin = account(env, "boss", "admin")
    assert admin.post("/api/market/sample").json()["added"] > 0
    items = f.get("/api/market/commodities?q=tom").json()["items"]
    assert items[0]["name"] == "Tomato" and items[0]["te"]
    rows = f.get(
        "/api/market/prices", params={"commodity": "Tomato", "district": "Guntur"}
    ).json()["rows"]
    assert rows[0]["district"] == "Guntur" and rows[0]["nearby"]
    t = f.get("/api/market/trend", params={"commodity": "Tomato"}).json()
    assert len(t["series"]) >= 25 and t["position"] in ("higher", "lower", "near")
    assert (
        f.post(
            "/api/market/alerts",
            json=dict(commodity="Tomato", direction="above", target=100),
        ).status_code
        == 200
    )
    growth.check_price_alerts()
    n = f.get("/api/notices").json()
    assert n["unread"] == 1 and "Tomato" in n["items"][0]["en"]
    growth.check_price_alerts()
    assert f.get("/api/notices").json()["unread"] == 1
    f.post("/api/notices/read")
    assert f.get("/api/notices").json()["unread"] == 0


def test_parse_agmarknet_records():
    good = {
        "State": "Andhra Pradesh",
        "District": "Guntur",
        "Market": "Guntur",
        "Commodity": "Chilli",
        "Variety": "Dry",
        "Arrival_Date": "17/12/2026",
        "Min_Price": "12000",
        "Max_Price": "15000",
        "Modal_Price": "14000",
    }
    bad = {**good, "Modal_Price": "NR"}
    got = growth.parse_records([good, bad])
    assert (
        len(got) == 1
        and got[0]["day"] == "2026-12-17"
        and got[0]["modal_price"] == 14000
    )


def test_photo_quality_and_types(env):
    f = farmer(env)
    for kind, msg in (("dark", "too dark"), ("flat", "blurry"), ("small", "too small")):
        r = check(f, kind)
        assert r.status_code == 422 and msg in r.json()["detail"].lower()
    r = f.post(
        "/api/doctor/checks",
        data={"crop": "Rice"},
        files=[("images", ("a.txt", b"not an image", "text/plain"))],
    )
    assert r.status_code == 415


def test_private_without_model_then_optional_officer_answer(env):
    f = farmer(env)
    r = check(f).json()
    assert (
        r["state"] == "unsure" and r["reason"] == "no_model" and not r.get("guidance")
    )
    assert not any(c.get("guidance") for c in f.get("/api/doctor/checks").json())
    stranger = farmer(env, "bob")
    assert stranger.get(f"/api/doctor/checks/{r['id']}").status_code == 404
    assert stranger.get(f"/api/doctor/images/{r['photos'][0]}").status_code == 404
    assert f.get(f"/api/doctor/images/{r['photos'][0]}").status_code == 200
    o = account(env, "doc", "agriculture_officer")
    assert o.get("/api/expert/queue").json() == []
    assert o.get(f"/api/doctor/checks/{r['id']}").status_code == 404
    assert o.get(f"/api/doctor/images/{r['photos'][0]}").status_code == 404
    assert o.post(f"/api/expert/checks/{r['id']}/answer", json=dict(label="x", severity="Low")).status_code == 404
    assert f.post(f"/api/doctor/checks/{r['id']}/officer").status_code == 200
    assert o.get(f"/api/doctor/images/{r['photos'][0]}").status_code == 200
    q = o.get("/api/expert/queue").json()
    assert len(q) == 1
    assert f.get("/api/expert/queue").status_code == 403
    ans = dict(
        label="leaf_blast",
        severity="Moderate",
        note_en="Drain extra water.",
        training=True,
    )
    assert o.post(f"/api/expert/checks/{r['id']}/answer", json=ans).status_code == 200
    assert o.post(f"/api/expert/checks/{r['id']}/answer", json=ans).status_code == 404
    assert f.get(f"/api/doctor/checks/{r['id']}").json()["state"] == "answered"
    assert f.get("/api/notices").json()["unread"] == 1
    with env() as db:
        assert db.query(Item).filter_by(kind="label").count() == 1


def test_no_training_label_without_consent(env):
    f = farmer(env)
    r = check(f, consent="false").json()
    assert f.post(f"/api/doctor/checks/{r['id']}/officer").status_code == 200
    o = account(env, "doc", "agriculture_officer")
    o.post(
        f"/api/expert/checks/{r['id']}/answer",
        json=dict(label="x", severity="Low", training=True),
    )
    with env() as db:
        assert db.query(Item).filter_by(kind="label").count() == 0


def make_onnx(path, classes=3):
    onnx = pytest.importorskip("onnx")
    from onnx import helper, TensorProto, numpy_helper
    import numpy as np

    size = 64
    w = np.zeros((3 * size * size, classes), dtype=np.float32)
    w[:, 0] = 0.01
    graph = helper.make_graph(
        [
            helper.make_node("Flatten", ["x"], ["f"]),
            helper.make_node("MatMul", ["f", "w"], ["y"]),
        ],
        "t",
        [helper.make_tensor_value_info("x", TensorProto.FLOAT, [1, 3, size, size])],
        [helper.make_tensor_value_info("y", TensorProto.FLOAT, [1, classes])],
        [numpy_helper.from_array(w, "w")],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)])
    model.ir_version = 8
    onnx.save(model, str(path))


def test_model_gate_and_inference(env, tmp_path):
    pytest.importorskip("onnxruntime")
    make_onnx(tmp_path / "models" / "rice.onnx")
    admin = account(env, "boss", "admin")
    f = farmer(env)
    body = dict(
        crop="Rice",
        version="t1",
        file="rice.onnx",
        classes=["leaf_blast", "healthy", "other"],
        top1=0.7,
        ece=0.2,
        recall={"leaf_blast": 0.5},
        test_counts={"leaf_blast": 3},
        size=64,
        temperature=0.05,
    )
    m = admin.post("/api/admin/models", json=body).json()
    weak = admin.post(f"/api/admin/models/{m['id']}/activate")
    assert weak.status_code == 409 and "Release gate" in weak.json()["detail"]
    assert check(f).json()["reason"] == "not_ready"
    assert (
        admin.post(
            "/api/admin/models", json={**body, "file": "../../etc/passwd.onnx"}
        ).status_code
        == 422
    )
    good = {
        **body,
        "version": "t2",
        "top1": 0.92,
        "ece": 0.03,
        "recall": {"leaf_blast": 0.9},
        "test_counts": {"leaf_blast": 150},
    }
    m2 = admin.post("/api/admin/models", json=good).json()
    assert admin.post(f"/api/admin/models/{m2['id']}/activate").status_code == 200
    o = account(env, "doc", "agriculture_officer")
    kb = dict(
        crop="Rice",
        label="leaf_blast",
        name_en="Leaf blast",
        symptoms_en="Grey spots",
        cultural_en=["Drain water"],
        sources=[dict(title="Rice guide", publisher="Univ", year="2024")],
    )
    k = o.post("/api/expert/kb", json=kb).json()
    r = check(f).json()
    assert r["state"] in ("result", "unsure") and len(r["top3"]) == 3
    if r["state"] == "result":
        assert r["guidance"] is None
    o.post(f"/api/expert/kb/{k['id']}/submit")
    assert o.post(f"/api/expert/kb/{k['id']}/approve").status_code == 403
    second = account(env, "doc2", "agriculture_officer")
    assert (
        second.post(
            f"/api/expert/kb/{k['id']}/approve", params={"te_reviewed": "false"}
        ).status_code
        == 200
    )
    r2 = check(f).json()
    if r2["state"] == "result":
        assert (
            r2["guidance"]["name_en"] == "Leaf blast"
            and r2["guidance"]["name_te"] is None
        )


def test_kb_chemical_rules(env):
    o = account(env, "doc", "agriculture_officer")
    admin = account(env, "boss", "admin")
    base = dict(crop="Rice", label="blast", name_en="Blast", symptoms_en="Spots")
    chem = dict(
        active="Examplecide",
        dose="1 ml per litre as per label",
        source="Univ guide 2024",
    )
    assert (
        o.post("/api/expert/kb", json={**base, "chemical": [chem]}).status_code == 422
    )
    src = [dict(title="Guide", publisher="Univ", year="2024")]
    assert (
        o.post(
            "/api/expert/kb", json={**base, "chemical": [chem], "sources": src}
        ).status_code
        == 200
    )
    assert (
        o.post("/api/expert/banned", json=dict(name="Examplecide")).status_code == 403
    )
    admin.post("/api/expert/banned", json=dict(name="Examplecide"))
    assert (
        o.post(
            "/api/expert/kb", json={**base, "chemical": [chem], "sources": src}
        ).status_code
        == 422
    )
    assert (
        o.post("/api/expert/kb", json={**base, "label": "Bad Label"}).status_code == 422
    )


def test_calendar_and_ledger(env):
    f = farmer(env)
    o = account(env, "doc", "agriculture_officer")
    tpl = dict(
        crop="Rice",
        steps=[
            dict(day=10, en="Weed check", te="కలుపు తనిఖీ"),
            dict(day=30, en="Spray", te="పిచికారీ", sensitive=True),
        ],
    )
    assert f.put("/api/expert/templates", json=tpl).status_code == 403
    assert o.put("/api/expert/templates", json=tpl).status_code == 200
    cal = f.get("/api/calendar").json()
    assert cal["has_plan"] and len(cal["tasks"]) == 2
    assert len(f.get("/api/calendar").json()["tasks"]) == 2
    t = f.post("/api/calendar", json=dict(title="Buy seed", due="2026-02-01")).json()
    assert f.put(f"/api/calendar/{t['id']}/done").json()["state"] == "done"
    assert f.delete(f"/api/calendar/{t['id']}").status_code == 200
    f.post(
        "/api/ledger",
        json=dict(kind="expense", amount=4200, category="Seeds", day="2026-01-05"),
    )
    f.post("/api/ledger", json=dict(kind="income", amount=48000, day="2026-04-01"))
    f.post("/api/ledger", json=dict(kind="income", amount=999, day="2025-01-01"))
    f.put("/api/ledger/acres", json=dict(acres=3))
    led = f.get("/api/ledger").json()
    assert (
        led["income"] == 48000 and led["expense"] == 4200 and led["per_acre"] == 14600
    )
    csv_text = f.get("/api/ledger/export").text
    assert csv_text.startswith("date,type")
    assert farmer(env, "bob").get("/api/ledger").json()["entries"] == []


def test_outbreak_needs_three_farmers(env):
    o = account(env, "doc", "agriculture_officer")
    for i in range(3):
        f = farmer(env, f"f{i}")
        r = check(f).json()
        assert f.post(f"/api/doctor/checks/{r['id']}/officer").status_code == 200
        o.post(
            f"/api/expert/checks/{r['id']}/answer",
            json=dict(label="leaf_blast", severity="Low"),
        )
        if i == 1:
            assert o.get("/api/officer/outbreaks").json()["clusters"] == []
    out = o.get("/api/officer/outbreaks").json()
    assert out["clusters"][0]["farmers"] == 3 and "email" not in str(out)
    assert farmer(env, "plain").get("/api/officer/outbreaks").status_code == 403


def test_account_delete_and_export(env, tmp_path):
    f = farmer(env)
    r = check(f).json()
    name = r["photos"][0]
    assert (tmp_path / "uploads" / name).exists()
    f.post("/api/ledger", json=dict(kind="expense", amount=5, day="2026-01-05"))
    assert "ledger" in f.get("/api/account/export").json() and "photos" not in str(
        f.get("/api/account/export").json()["check"]
    )
    assert (
        f.post(
            "/api/account/delete", json=dict(confirm="nope", password="testing-strong")
        ).status_code
        == 422
    )
    assert (
        f.post(
            "/api/account/delete",
            json=dict(confirm="DELETE", password="wrong-password"),
        ).status_code
        == 403
    )
    assert (
        f.post(
            "/api/account/delete",
            json=dict(confirm="DELETE", password="testing-strong", reason="Not needed"),
        ).status_code
        == 200
    )
    assert not (tmp_path / "uploads" / name).exists()
    assert f.get("/api/me").status_code == 401
    with env() as db:
        assert db.query(User).count() == 0
        assert db.query(Item).filter(Item.kind.in_(["check", "ledger"])).count() == 0


def test_delete_request_needs_email_service(env, monkeypatch):
    for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"):
        monkeypatch.delenv(k, raising=False)
    c = TestClient(app, headers={"X-Vignan": "1"})
    assert (
        c.post("/api/delete-request", json=dict(email="a@example.com")).status_code
        == 503
    )
    assert c.post("/api/delete-confirm", json=dict(token="x" * 20)).status_code == 400


def test_last_admin_cannot_delete(env):
    a = account(env, "boss", "admin")
    assert (
        a.post(
            "/api/account/delete",
            json=dict(confirm="DELETE", password="testing-strong"),
        ).status_code
        == 409
    )

def test_model_failure_stays_private(env, monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setattr(growth, "active_model", lambda *_: SimpleNamespace(id=91, data={"file": "missing.onnx"}))
    r = check(farmer(env)).json()
    assert r["state"] == "unsure" and r["reason"] == "model_unavailable"
    assert not r["label"] and not r.get("asked")


def test_rice_pilot_real_upload(env, monkeypatch):
    from pathlib import Path
    monkeypatch.setenv("RICE_PILOT", "1")
    monkeypatch.setattr(growth, "prod", False)
    f = farmer(env)
    assert f.get("/api/doctor/coverage").json()["rice_pilot"]
    def upload(*names):
        return f.post("/api/doctor/checks", data={"crop":"వరి"}, files=[
            ("images",("leaf.jpg",(Path(__file__).parent/"rice_pilot"/(name+".jpg")).read_bytes(),"image/jpeg"))
            for name in names
        ]).json()
    r = upload("brown_spot")
    assert r["state"]=="result" and r["pilot"] and r["label"]=="brown_spot"
    assert r["guidance"]["cultural_en"] and r["guidance"]["cultural_te"]
    assert not r["guidance"]["chemical"]
    assert f.get(f"/api/doctor/checks/{r['id']}").json()["guidance"]==r["guidance"]
    o=account(env,"reviewer","agriculture_officer")
    assert not o.get("/api/expert/queue").json()
    assert o.get(f"/api/doctor/images/{r['photos'][0]}").status_code==404
    mixed=upload("brown_spot","bacterial_leaf_blight")
    assert mixed["state"]=="unsure" and not mixed["label"]
    monkeypatch.setattr(growth, "prod", True)
    assert not f.get("/api/doctor/coverage").json()["rice_pilot"]
    assert upload("brown_spot")["reason"]=="no_model"


def test_market_csv_requires_admin_and_validates_all_rows(env, monkeypatch):
    monkeypatch.setenv("DATA_GOV_IN_API_KEY", "")
    f = farmer(env)
    a = account(env, "importer", "admin")
    header = "State,District,Market,Commodity,Variety,Arrival_Date,Min_Price,Max_Price,Modal_Price\n"
    row = "Andhra Pradesh,Guntur,Guntur,Chilli,Dry,01/02/2024,100,300,200\n"
    def send(client, body):
        return client.post("/api/market/import", files={"sheet":("p.csv",header+body,"text/csv")})
    assert send(f,row).status_code==403
    assert send(a,row+row.replace("200","NaN")).status_code==422
    assert send(a,row+row).status_code==422
    assert f.get("/api/market/commodities").json()["items"]==[]
    assert send(a,row).json()=={"added":1,"rows":1}
    assert send(a,row).json()=={"added":0,"rows":1}
    assert f.get("/api/market/commodities").json()["items"][0]["modal"]==200
    assert a.post("/api/market/sample").status_code==409
    assert a.post("/api/market/sync").status_code==503


def test_field_crop_examples_and_telugu_aliases(env, monkeypatch):
    import json
    from pathlib import Path
    monkeypatch.setenv("FIELD_CROP_PILOT","1")
    monkeypatch.setattr(growth,"prod",False)
    f=farmer(env)
    samples=Path(__file__).resolve().parents[1]/"docs"/"crop-examples"
    examples=json.loads((samples/"examples.json").read_text())
    aliases={"Chilli":"మిరప", "Cotton":"పత్తి", "Groundnut":"వేరుశెనగ",
             "Tomato":"టమాటా", "Maize":"మొక్కజొన్న"}
    assert set(f.get("/api/doctor/coverage").json()["pilots"]) == set(aliases)
    for crop, alias in aliases.items():
        example=examples[crop]
        res=f.post("/api/doctor/checks",data={"crop":alias},
            files={"images":("photo.jpg",(samples/example["image"]).read_bytes(),"image/jpeg")})
        assert res.status_code==200
        r=res.json()
        assert r["crop"]==crop and r["pilot"] and r["label"]==example["actual"]
        assert r["guidance"]["cultural_te"] and r["guidance"]["cultural_en"]
        assert not r.get("asked") and not r["guidance"]["chemical"]
        assert f.get(f"/api/doctor/checks/{r['id']}").json()["label"]==r["label"]
    assert account(env,"reviewer","agriculture_officer").get("/api/expert/queue").json()==[]
    assert check(f,crop="Mango").json()["reason"]=="no_model"
    monkeypatch.setattr(growth,"prod",True)
    assert not f.get("/api/doctor/coverage").json()["pilots"]
    assert check(f,crop="Maize").json()["reason"]=="no_model"


def test_pilot_guidance_coverage():
    import field_crops, rice
    for cards in field_crops.CARDS.values():
        for label in cards:
            guide = rice.advice(label, cards)
            for lang in ("en", "te"):
                assert guide["name_" + lang] and guide["symptoms_" + lang]
                assert all(guide["cultural_" + lang])
            assert not guide["chemical"]
    groundnut = rice.advice("healthy", field_crops.CARDS["Groundnut"])
    assert "early leaf spot" in groundnut["symptoms_en"]
    assert "nutrient stress" in groundnut["symptoms_en"]
