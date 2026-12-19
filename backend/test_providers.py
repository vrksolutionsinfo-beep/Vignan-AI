import sources
from fastapi import HTTPException
from main import app
from fastapi.testclient import TestClient

def test_missing_provider_inputs(monkeypatch):
    def down(*args):
        raise HTTPException(503,"Unavailable")
    monkeypatch.setattr(sources,"meteo",down)
    monkeypatch.setattr(sources,"flow",down)
    monkeypatch.setattr(sources,"ow",lambda *args:[{"temp":30,"rain":1,"time":"2025-01-01T00:00Z"}])
    data=sources.conditions(12,77,-1)
    assert data["source"]=="OpenWeather"
    assert data["score"] is None and data["current"]=={}
    monkeypatch.setattr(sources,"ow",down)
    sources.conditions.cache_clear()
    monkeypatch.setitem(app.dependency_overrides, sources.current, lambda: object())
    assert TestClient(app).get("/api/weather?lat=12&lon=77").status_code == 503

def test_weather_requires_account():
    assert TestClient(app).get("/api/weather?lat=12&lon=77").status_code == 401

def test_untrusted_mutation():
    assert TestClient(app).post("/api/signup",json={}).status_code==403

def test_private_layer_requires_account():
    assert TestClient(app).get("/api/layer/fires").status_code==401
