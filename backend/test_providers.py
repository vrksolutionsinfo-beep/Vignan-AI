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


def test_weather_map_requires_account_and_returns_grid(monkeypatch):
    assert TestClient(app).get("/api/weather-map?lat=17.38&lon=78.48").status_code == 401
    monkeypatch.setitem(app.dependency_overrides, sources.current, lambda: object())
    monkeypatch.setattr(
        sources,
        "weather_grid",
        lambda lat, lon, period: {
            "updated": "2026-12-21T06:00:00Z",
            "source": "Open-Meteo",
            "points": [
                {
                    "lat": lat,
                    "lon": lon,
                    "label": "Here",
                    "is_center": True,
                    "temp": 27.2,
                    "humidity": 60,
                    "precipitation": 1.4,
                    "rain": 1.4,
                    "weather_code": 61,
                    "cloud_cover": 80,
                    "wind_speed": 6.1,
                }
            ],
        },
    )
    monkeypatch.setattr(
        sources,
        "radar_meta",
        lambda period: {
            "host": "https://tilecache.rainviewer.com",
            "path": "/v2/radar/abc",
            "time": 1700000000,
            "tile_url": "https://tilecache.rainviewer.com/v2/radar/abc/256/{z}/{x}/{y}/2/1_1.png",
        },
    )
    res = TestClient(app).get("/api/weather-map?lat=17.38&lon=78.48")
    assert res.status_code == 200
    body = res.json()
    assert body["radar"]["tile_url"].endswith(".png")
    assert body["points"][0]["rain"] == 1.4
    app.dependency_overrides.pop(sources.current, None)
