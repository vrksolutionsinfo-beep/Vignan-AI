from datetime import datetime, timezone
from types import SimpleNamespace
import pytest
from fastapi import HTTPException
import growth, main, sources
from test_app import sessions, account, farm


def test_public_fire_feed_nearby_recent_and_valid(monkeypatch):
    now = datetime(2026, 7, 3, 12, tzinfo=timezone.utc)
    header = "latitude,longitude,acq_date,acq_time\n"
    near = "16.48,80.58,2026-07-03,0935\n"
    far = "17.48,80.58,2026-07-03,0940\n"
    old = "16.48,80.58,2026-07-02,0100\n"
    future = "16.48,80.58,2026-07-04,0100\n"
    result = sources.nearby_detections(header+near+far+old+future,16.5,80.6,now)
    assert len(result["points"]) == 1 and "09:35 UTC" in result["points"][0]["time"]
    assert sources.nearby_detections(header+far,16.5,80.6,now)["points"] == []
    for csv in [header, header+old, header+future, "HTML error", header+"nan,80.6,2026-07-03,0200"]:
        with pytest.raises(HTTPException):
            sources.nearby_detections(csv,16.5,80.6,now)


def test_partial_weather_is_unknown(monkeypatch):
    user = SimpleNamespace(farm=farm)
    for values,expected in [([0,None],None),([0],None),([0,0],0),([1.3,2],3.3),([-1,1],None)]:
        monkeypatch.setattr(sources,"summary",lambda *args: {"days":[{"rain":r} for r in values]})
        assert growth.rain_soon(user)==expected


def test_keyless_questions_and_week_plan(sessions,monkeypatch):
    a = account(sessions,"fielddemo")
    b = account(sessions,"fieldsecond")
    for client in (a,b):
        assert client.put("/api/farm",json={**farm,"crop":"Chilli"}).status_code == 200
    monkeypatch.setenv("ENABLE_WATSONX","0")
    monkeypatch.setattr(main,"token",lambda *_: pytest.fail("unexpected cloud call"))
    monkeypatch.setattr(sources,"summary",lambda *_: {"days":[{"date":"2026-08-01","rain":1.2}],"updated":"test"})
    def ask(text,lang="en",client=a):
        r=client.post("/api/ask",json={"text":text,"lang":lang})
        assert r.status_code==200,r.text
        return r.json()
    assert ask("chilli powdery mildew")["href"]=="/doctor"
    assert ask("tomato early blight")["text"].startswith("Tomato")
    assert ask("వర్ష సూచన","te")["text"].startswith("వర్ష")
    assert ask("Water needs")["href"]=="/water"
    assert ask("Market prices")["href"]=="/market"
    assert ask("My last scan")["href"]=="/doctor"
    assert "dose" in ask("spray dose for mildew")["text"]
    assert "No verified answer" in ask("unrelated topic")["text"]
    assert a.post("/api/calendar/field-checks",json={}).json()=={"added":3}
    assert a.post("/api/calendar/field-checks",json={}).json()=={"added":0}
    plan=a.get("/api/calendar").json()["tasks"]
    assert len(plan)==3 and all(t["te"] for t in plan)
    assert b.get("/api/calendar").json()["tasks"]==[]
    assert "Inspect leaves" in ask("Open tasks")["text"]
    assert "No open tasks" in ask("Open tasks",client=b)["text"]
    assert "ఆకులను" in ask("పనులు","te")["text"]

