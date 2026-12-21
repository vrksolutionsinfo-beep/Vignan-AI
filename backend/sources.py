from core import env, stamp, current
from fastapi import APIRouter, Depends, HTTPException, Response, Query
from functools import lru_cache
from datetime import datetime, timezone, timedelta
from time import time
from concurrent.futures import ThreadPoolExecutor
import requests, csv, io

router = APIRouter(prefix="/api")
health = {}


def mark(name, error=None):
    previous = health.get(name, {})
    health[name] = {
        "source": name,
        "error": error,
        "checked": stamp(),
        "success": previous.get("success") if error else stamp(),
    }


def fetch(name, url, params=None, mode="json", headers=None, body=None):
    for attempt in range(2):
        try:
            r = requests.request(
                "POST" if body else "GET",
                url,
                params=params,
                headers=headers,
                json=body,
                timeout=(3, 12),
                allow_redirects=False,
            )
            if r.status_code in (400, 401, 403):
                mark(name, "Provider rejected request")
                raise HTTPException(503, "Provider rejected request")
            r.raise_for_status()
            if mode == "png" and not r.content.startswith(b"\x89PNG"):
                raise ValueError
            result = (
                r.json() if mode == "json" else r.content if mode == "png" else r.text
            )
            mark(name)
            return result
        except (ValueError, requests.RequestException):
            if attempt:
                mark(name, "Unavailable")
                raise HTTPException(503, "Data unavailable")


@lru_cache(512)
def tile(z, x, y, period):
    return fetch(
        "MapTiler",
        f"https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png",
        {"key": env("MAPTILER_API_KEY")},
        "png",
        {"Origin": env("MAPTILER_APP_ORIGIN") or "http://localhost:3000"},
    )


@router.get("/tiles/{z}/{x}/{y}")
def tiles(z: int, x: int, y: int):
    if (
        not env("MAPTILER_API_KEY")
        or not 0 <= z <= 19
        or not 0 <= x < 2**z
        or not 0 <= y < 2**z
    ):
        raise HTTPException(404)
    return Response(tile(z, x, y, int(time() / 3600)), media_type="image/png")


@lru_cache(256)
def meteo(lat, lon, period):
    return fetch(
        "Open-Meteo",
        "https://api.open-meteo.com/v1/forecast",
        {
            "latitude": lat,
            "longitude": lon,
            "timezone": "Asia/Kolkata",
            "current": "temperature_2m,relative_humidity_2m,wind_speed_10m",
            "hourly": "temperature_2m,precipitation",
            "daily": "precipitation_sum,et0_fao_evapotranspiration",
            "past_days": 30,
            "forecast_days": 7,
        },
    )


@lru_cache(256)
def flow(lat, lon, period):
    return fetch(
        "GloFAS",
        "https://flood-api.open-meteo.com/v1/flood",
        {
            "latitude": lat,
            "longitude": lon,
            "daily": "river_discharge",
            "timezone": "Asia/Kolkata",
            "past_days": 30,
            "forecast_days": 7,
        },
    )["daily"]


@lru_cache(256)
def ow(lat, lon, period):
    if not env("OPENWEATHER_API_KEY"):
        return []
    data = fetch(
        "OpenWeather",
        "https://api.openweathermap.org/data/2.5/forecast",
        {
            "lat": lat,
            "lon": lon,
            "units": "metric",
            "appid": env("OPENWEATHER_API_KEY"),
        },
    )
    return [
        {
            "time": datetime.fromtimestamp(
                r["dt"], timezone(timedelta(hours=5, minutes=30))
            ).isoformat(),
            "temp": r["main"]["temp"],
            "rain": r.get("rain", {}).get("3h", 0),
        }
        for r in data["list"]
    ]


def rank(value, series):
    valid = [x for x in series if x is not None]
    if value is None or len(valid) < 20:
        return None
    return round(100 * sum(x < value for x in valid) / len(valid), 1)


def unpack(job):
    try:
        return job.result()
    except (KeyError, TypeError, ValueError, HTTPException):
        return None


@lru_cache(256)
def conditions(lat, lon, period):
    with ThreadPoolExecutor(3) as pool:
        jobs = [pool.submit(f, lat, lon, period) for f in (meteo, ow, flow)]
        met, forecast, river = map(unpack, jobs)
    if not met and not forecast:
        raise HTTPException(503, "Forecast unavailable")
    result = dict(
        updated=stamp(),
        source="OpenWeather" if forecast else "Open-Meteo",
        forecast=forecast or [],
        days=[],
        past=[],
        hourly=[],
        current={},
        factors=[],
        score=None,
        anomaly=None,
    )
    if not met:
        return result
    today = met["current"]["time"][:10]
    h = met["hourly"]
    hourly = [
        dict(time=t, temp=c, rain=r)
        for t, c, r in zip(
            h["time"], h["temperature_2m"], h["precipitation"], strict=True
        )
        if t >= met["current"]["time"]
    ][:24]
    d = met["daily"]
    days = [
        dict(date=t, rain=r, et=e)
        for t, r, e in zip(
            d["time"],
            d["precipitation_sum"],
            d["et0_fao_evapotranspiration"],
            strict=True,
        )
    ]
    past = [row for row in days if row["date"] < today]
    future = [row for row in days if row["date"] >= today]
    history = [r["rain"] for r in past]
    rain = future[0]["rain"]
    anomaly = (
        round(rain - sum(history) / 30, 2)
        if len(history) == 30 and None not in history and rain is not None
        else None
    )
    discharge = dict(zip(river["time"], river["river_discharge"])) if river else {}
    recent = (
        sum(history[-3:]) if len(history) >= 3 and None not in history[-3:] else None
    )
    windows = [
        sum(history[i : i + 3])
        for i in range(len(history) - 3)
        if None not in history[i : i + 3]
    ]
    factors = [
        dict(name=name, value=v, rank=rank(v, baseline), weight=w, unit=unit)
        for name, v, baseline, w, unit in [
            ("Forecast rain", rain, history, 40, "mm"),
            ("Past 3 days", recent, windows, 30, "mm"),
            (
                "River discharge",
                discharge.get(today),
                [v for k, v in discharge.items() if k < today],
                30,
                "m³/s",
            ),
        ]
    ]
    score = (
        round(sum(f["weight"] * f["rank"] / 100 for f in factors))
        if all(f["rank"] is not None for f in factors)
        else None
    )
    result.update(
        current=met["current"],
        days=future,
        hourly=hourly,
        past=past,
        factors=factors,
        anomaly=anomaly,
        score=score,
        forecast=forecast or hourly,
    )
    return result


def summary(lat, lon):
    try:
        return conditions(round(lat, 2), round(lon, 2), int(time() / 900))
    except (ValueError, KeyError, TypeError, IndexError):
        raise HTTPException(503, "Forecast unavailable")


@router.get("/weather")
def weather(lat: float = Query(ge=-90, le=90), lon: float = Query(ge=-180, le=180), user=Depends(current)):
    return summary(lat, lon)


@lru_cache(4)
def cyclone_data(historical, period):
    file = "last3years" if historical else "ACTIVE"
    data = fetch(
        "NOAA IBTrACS",
        f"https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.{file}.list.v04r01.csv",
        mode="csv",
    )
    storms = {}
    for r in csv.DictReader(io.StringIO(data)):
        if r["BASIN"].strip() != "NI" or not r["LAT"].strip() or not r["LON"].strip():
            continue
        storms.setdefault(
            r["SID"], dict(name=r["NAME"].strip(), id=r["SID"], points=[])
        )["points"].append(
            dict(
                time=r["ISO_TIME"] + " UTC",
                lat=float(r["LAT"]),
                lon=float(r["LON"]),
                wind=r["WMO_WIND"].strip(),
            )
        )
    return dict(updated=stamp(), tracks=list(reversed(storms.values())))


@router.get("/cyclones")
def cyclones(historical: bool = False, user=Depends(current)):
    return cyclone_data(historical, int(time() / 3600))


@lru_cache(128)
def imagery(lat, lon, period):
    start = (datetime.now(timezone.utc) - timedelta(days=30)).strftime(
        "%Y-%m-%dT00:00:00Z"
    )
    rows = fetch(
        "Copernicus",
        "https://catalogue.dataspace.copernicus.eu/odata/v1/Products",
        {
            "$filter": f"Collection/Name eq 'SENTINEL-1' and ContentDate/Start gt {start} and OData.CSC.Intersects(area=geography'SRID=4326;POINT({lon} {lat})')",
            "$orderby": "ContentDate/Start desc",
            "$top": 3,
            "$select": "Name,ContentDate,Id",
        },
    )["value"]
    return {"updated": stamp(), "scenes": [r["ContentDate"]["Start"] for r in rows]}


FIRMS_SOUTH_ASIA = (
    "https://firms.modaps.eosdis.nasa.gov/data/active_fire/"
    "noaa-20-viirs-c2/csv/J1_VIIRS_C2_South_Asia_24h.csv"
)


@lru_cache(2)
def regional_fire_csv(period):
    return fetch("NASA FIRMS", FIRMS_SOUTH_ASIA, mode="csv")


def nearby_detections(data, lat, lon, now):
    import math
    reader = csv.DictReader(io.StringIO(data.lstrip("\ufeff")))
    required = {"latitude", "longitude", "acq_date", "acq_time"}
    if not required.issubset(reader.fieldnames or []):
        raise HTTPException(503, "Invalid fire feed")
    newest, points = None, []
    try:
        for row in reader:
            x, y = float(row["latitude"]), float(row["longitude"])
            if not (math.isfinite(x) and math.isfinite(y) and -90 <= x <= 90 and -180 <= y <= 180):
                raise ValueError
            when = datetime.strptime(row["acq_date"]+" "+row["acq_time"].zfill(4),
                                     "%Y-%m-%d %H%M").replace(tzinfo=timezone.utc)
            if not timedelta(0) <= now-when <= timedelta(hours=24):
                continue
            newest = max(newest or when, when)
            if abs(x-lat)<=.25 and abs(y-lon)<=.25:
                points.append(dict(lat=x,lon=y,time=when.strftime("%Y-%m-%d %H:%M UTC")))
    except (ValueError, TypeError, AttributeError, csv.Error):
        raise HTTPException(503, "Invalid fire data")
    if not newest:
        raise HTTPException(503, "Fire feed freshness unknown")
    return dict(updated=newest.isoformat(), points=points, source="NASA FIRMS NOAA-20")


@lru_cache(128)
def detections(lat, lon, period):
    # The public download covers South Asia. Keep the search within the India service area.
    if not (7 <= lat <= 36 and 68 <= lon <= 97):
        raise HTTPException(503, "Outside regional fire feed")
    try:
        return nearby_detections(regional_fire_csv(period),lat,lon,datetime.now(timezone.utc))
    except HTTPException:
        mark("NASA FIRMS","Unavailable or stale")
        raise


@router.get("/layer/{name}")
def layer(name: str, user=Depends(current)):
    if not user.farm:
        raise HTTPException(409, "Set up your farm")
    if name not in ("fires", "satellite"):
        raise HTTPException(404)
    return (imagery if name == "satellite" else detections)(
        round(user.farm["lat"], 2), round(user.farm["lon"], 2), int(time() / 1800)
    )


PUBLIC_HUBS = [
    {"id": "vijayawada", "en": "Vijayawada", "te": "విజయవాడ", "lat": 16.51, "lon": 80.65},
    {"id": "visakhapatnam", "en": "Visakhapatnam", "te": "విశాఖపట్నం", "lat": 17.69, "lon": 83.22},
    {"id": "guntur", "en": "Guntur", "te": "గుంటూరు", "lat": 16.31, "lon": 80.44},
    {"id": "tirupati", "en": "Tirupati", "te": "తిరుపతి", "lat": 13.63, "lon": 79.42},
    {"id": "rajahmundry", "en": "Rajahmundry", "te": "రాజమండ్రి", "lat": 17.00, "lon": 81.80},
    {"id": "nellore", "en": "Nellore", "te": "నెల్లూరు", "lat": 14.44, "lon": 79.99},
    {"id": "kurnool", "en": "Kurnool", "te": "కర్నూలు", "lat": 15.83, "lon": 78.04},
    {"id": "amaravati", "en": "Amaravati", "te": "అమరావతి", "lat": 16.57, "lon": 80.36},
]


def risk_level(score):
    if score is None:
        return "unavailable"
    if score >= 90:
        return "high"
    if score >= 70:
        return "elevated"
    if score >= 40:
        return "watch"
    return "low"


@router.get("/public/intelligence")
def public_intelligence(
    hub: str = Query("vijayawada", max_length=32),
    lat: float | None = Query(None, ge=6, le=38),
    lon: float | None = Query(None, ge=67, le=98),
):
    """Public, cached weather & experimental flood screening feed for all users.
    Contains zero user data or secrets. Never treats screening index as official warning.
    """
    selected = next((h for h in PUBLIC_HUBS if h["id"] == hub), PUBLIC_HUBS[0])
    target_lat = lat if lat is not None and lon is not None else selected["lat"]
    target_lon = lon if lat is not None and lon is not None else selected["lon"]
    data = summary(target_lat, target_lon)
    source_label = "Open-Meteo · GloFAS" if data["score"] is not None else ("Open-Meteo" if data["days"] else data["source"])
    return {
        "hub": selected if lat is None else {"id": "custom", "en": "Your location", "te": "మీ స్థానం", "lat": round(target_lat, 2), "lon": round(target_lon, 2)},
        "hubs": PUBLIC_HUBS,
        "updated": data["updated"],
        "source": source_label,
        "current": data["current"],
        "score": data["score"],
        "level": risk_level(data["score"]),
        "anomaly": data["anomaly"],
        "factors": data["factors"],
        "days": data["days"][:7],
        "hourly": data["hourly"][:12],
        "note": "Experimental screening estimate; follow official IMD/APSDMA warnings.",
    }
