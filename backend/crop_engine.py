"""Live agronomic crop recommendation engine grounded in FAO 56, Open-Meteo weather, soil/water fit, and live Agmarknet prices."""
from datetime import date
from sqlalchemy import func
import sources

# Grounded agronomic profiles (FAO 56 Table 12 mid-season Kc + Indian seasonal/soil/temp suitability)
CROP_PROFILES = [
    {
        "crop": "Rice",
        "te": "వరి",
        "market_key": "Paddy",
        "seasons": ("Kharif", "Rabi"),
        "temp_min": 20,
        "temp_max": 36,
        "soils": ("clay", "loam", "alluvial", "black"),
        "water_need": "High",
        "kc": 1.20,
        "en_note": "Thrives in warm weather with reliable canal or borewell water and moisture-retentive soils.",
        "te_note": "వెచ్చని వాతావరణం, కాలువ లేదా బోరు నీరు, తేమ నిలిపే నేలల్లో బాగా పెరుగుతుంది.",
        "risk_en": "High water demand; watch for blast and brown plant hopper in humid spells.",
        "risk_te": "నీటి అవసరం ఎక్కువ; తేమ ఎక్కువగా ఉన్నప్పుడు అగ్గితెగులు, దోమపోటు గమనించండి.",
    },
    {
        "crop": "Groundnut",
        "te": "వేరుశనగ",
        "market_key": "Groundnut",
        "seasons": ("Kharif", "Rabi", "Zaid"),
        "temp_min": 22,
        "temp_max": 35,
        "soils": ("sandy", "red", "loam"),
        "water_need": "Moderate",
        "kc": 1.15,
        "en_note": "Well-suited for light, well-drained sandy or red loam soils with moderate irrigation.",
        "te_note": "నీరు నిలవని ఎర్ర నేలలు, ఇసుక నేలల్లో మితమైన నీటితో బాగా పండుతుంది.",
        "risk_en": "Avoid waterlogging; monitor early leaf spot and rust.",
        "risk_te": "నీరు నిలవకుండా చూడండి; ఆకుమచ్చ, తుప్పు తెగులు గమనించండి.",
    },
    {
        "crop": "Tomato",
        "te": "టమాటా",
        "market_key": "Tomato",
        "seasons": ("Kharif", "Rabi", "Zaid"),
        "temp_min": 18,
        "temp_max": 32,
        "soils": ("loam", "red", "sandy", "black"),
        "water_need": "Moderate",
        "kc": 1.15,
        "en_note": "Strong year-round vegetable option in mild-to-warm temperatures with drip or furrow irrigation.",
        "te_note": "మితమైన ఉష్ణోగ్రతలో డ్రిప్ లేదా సాగునీటితో ఏడాది పొడవునా మంచి దిగుబడినిస్తుంది.",
        "risk_en": "Sensitive to sudden heavy rain and heat stress; check for early blight and leaf curl.",
        "risk_te": "అకాల వర్షం, అధిక వేడికి సున్నితంగా ఉంటుంది; ఆకుమాడు, ముడత తెగులు గమనించండి.",
    },
    {
        "crop": "Chilli",
        "te": "మిరప",
        "market_key": "Chilli",
        "seasons": ("Kharif", "Rabi"),
        "temp_min": 20,
        "temp_max": 35,
        "soils": ("black", "loam", "red"),
        "water_need": "Moderate",
        "kc": 1.05,
        "en_note": "Performs well in black cotton and well-drained loamy soils during warm-to-mild seasons.",
        "te_note": "నల్లరేగడి, నీరు పోయే ఎర్ర నేలల్లో మంచి దిగుబడి, ధర సామర్థ్యం కలిగి ఉంటుంది.",
        "risk_en": "Watch for thrips, mites, and powdery mildew during dry-warm spells.",
        "risk_te": "పొడి-వెచ్చని వాతావరణంలో తామరపురుగులు, బూడిద తెగులు గమనించండి.",
    },
    {
        "crop": "Maize",
        "te": "మొక్కజొన్న",
        "market_key": "Maize",
        "seasons": ("Kharif", "Rabi", "Zaid"),
        "temp_min": 18,
        "temp_max": 34,
        "soils": ("loam", "red", "black", "alluvial"),
        "water_need": "Moderate",
        "kc": 1.20,
        "en_note": "Adaptable across seasons with good drainage and moderate rainfall or supplemental irrigation.",
        "te_note": "నీరు నిలవని నేలల్లో మితమైన వర్షం లేదా తక్కువ నీటి తడులతో అన్ని కాలాల్లో సాగు చేయవచ్చు.",
        "risk_en": "Critical moisture needed at tasseling/silking; monitor fall armyworm and leaf blight.",
        "risk_te": "పూత దశలో నీటి లోటు రాకుండా చూడండి; కత్తెర పురుగు గమనించండి.",
    },
    {
        "crop": "Cotton",
        "te": "పత్తి",
        "market_key": "Cotton",
        "seasons": ("Kharif",),
        "temp_min": 22,
        "temp_max": 38,
        "soils": ("black", "clay", "loam"),
        "water_need": "Moderate",
        "kc": 1.15,
        "en_note": "Deep black and clay-loam soils retain moisture well for long-duration Kharif cotton.",
        "te_note": "నల్లరేగడి నేలల్లో ఖరీఫ్ పత్తి తేమను బాగా నిలుపుకొని స్థిరమైన దిగుబడినిస్తుంది.",
        "risk_en": "Avoid waterlogging; monitor bollworm and sucking pests.",
        "risk_te": "నీరు నిలవకుండా చూడండి; కాయతొలుచు పురుగు, రసం పీల్చే పురుగులను గమనించండి.",
    },
    {
        "crop": "Bengal Gram",
        "te": "శనగ",
        "market_key": "Bengal Gram",
        "seasons": ("Rabi",),
        "temp_min": 15,
        "temp_max": 30,
        "soils": ("black", "clay", "loam"),
        "water_need": "Low",
        "kc": 1.00,
        "en_note": "Ideal low-water Rabi pulse crop thriving on residual soil moisture in black and clay soils.",
        "te_note": "రబీ కాలంలో నల్లరేగడి నేలల్లోని నిల్వ తేమతో తక్కువ నీటితో పండే అద్భుతమైన పంట.",
        "risk_en": "Excess irrigation causes wilt; watch for pod borer.",
        "risk_te": "అధిక నీరు వడలు తెగులుకు దారితీస్తుంది; కాయతొలుచు పురుగు గమనించండి.",
    },
    {
        "crop": "Onion",
        "te": "ఉల్లి",
        "market_key": "Onion",
        "seasons": ("Rabi", "Kharif", "Zaid"),
        "temp_min": 15,
        "temp_max": 32,
        "soils": ("loam", "red", "sandy"),
        "water_need": "Moderate",
        "kc": 1.05,
        "en_note": "Cool-to-mild weather and friable loam soil support strong bulb formation.",
        "te_note": "చల్లని నుండి మితమైన వాతావరణం, గుల్ల నేలల్లో మంచి గడ్డ దిగుబడి వస్తుంది.",
        "risk_en": "Stop irrigation 10–15 days before harvest; watch for purple blotch.",
        "risk_te": "కోతకు 10–15 రోజుల ముందు నీరు ఆపండి; ఊదా మచ్చ తెగులు గమనించండి.",
    },
]


def current_season(today: date | None = None) -> tuple[str, str]:
    m = (today or date.today()).month
    if 6 <= m <= 10:
        return ("Kharif", "ఖరీఫ్")
    if m >= 11 or m <= 2:
        return ("Rabi", "రబీ")
    return ("Zaid", "వేసవి (జైద్)")


def recommend_crops(
    farm: dict | None,
    db,
    Price,
    lat_override: float | None = None,
    lon_override: float | None = None,
    soil_override: str | None = None,
) -> dict:
    season_en, season_te = current_season()
    lat = lat_override if lat_override is not None else (farm or {}).get("lat", 16.506)
    lon = lon_override if lon_override is not None else (farm or {}).get("lon", 80.648)
    soil_raw = (soil_override or (farm or {}).get("soil") or "").strip()
    soil = soil_raw.lower()
    water = ((farm or {}).get("water") or "").lower()
    current_crop = ((farm or {}).get("crop") or "").lower()

    weather = sources.summary(lat, lon)
    temp = (weather.get("current") or {}).get("temperature_2m")
    days = weather.get("days") or []
    rain_7d = round(sum((d.get("rain") or 0) for d in days[:7]), 1) if days else None
    et0_7d = round(sum((d.get("et") or 0) for d in days[:7]), 1) if days else None

    # Fetch latest live mandi prices from Supabase/SQLite
    latest_day = db.query(func.max(Price.day)).scalar()
    market_map: dict[str, tuple[float, int]] = {}
    if latest_day:
        rows = (
            db.query(
                Price.commodity,
                func.avg(Price.modal_price),
                func.count(func.distinct(Price.market)),
            )
            .filter(Price.day == latest_day)
            .group_by(Price.commodity)
            .all()
        )
        for comm, avg_p, cnt in rows:
            market_map[str(comm).lower()] = (round(float(avg_p), 1), int(cnt))

    rainfed = any(k in water for k in ("rain", "dry", "none", "వర్ష"))
    irrigated = any(k in water for k in ("canal", "bore", "drip", "well", "tank", "కాలువ", "బోరు", "డ్రిప్"))

    ranked = []
    for p in CROP_PROFILES:
        score = 52
        reasons_en = []
        reasons_te = []

        if season_en in p["seasons"]:
            score += 20
            reasons_en.append(f"Ideal for {season_en} season")
            reasons_te.append(f"{season_te} కాలానికి అనువైనది")
        else:
            score -= 10
            reasons_en.append(f"Off-season for {season_en}")
            reasons_te.append(f"{season_te} కాలానికి ప్రధాన పంట కాదు")

        if temp is not None:
            if p["temp_min"] <= temp <= p["temp_max"]:
                score += 14
                reasons_en.append(f"Live temp {temp:.1f}°C is in optimal range ({p['temp_min']}–{p['temp_max']}°C)")
                reasons_te.append(f"ప్రస్తుత ఉష్ణోగ్రత {temp:.1f}°C అనుకూలంగా ఉంది")
            else:
                score -= 8
                reasons_en.append(f"Live temp {temp:.1f}°C is outside optimal {p['temp_min']}–{p['temp_max']}°C")
                reasons_te.append(f"ప్రస్తుత ఉష్ణోగ్రత {temp:.1f}°C కొంత ఎక్కువ/తక్కువగా ఉంది")

        if soil:
            if any(s in soil for s in p["soils"]):
                score += 10
                reasons_en.append(f"Matches your {soil_raw} soil")
                reasons_te.append(f"మీ {soil_raw} నేలకు సరిపోతుంది")

        if p["water_need"] == "High":
            if irrigated or (rain_7d is not None and rain_7d >= 25):
                score += 6
            elif rainfed:
                score -= 16
                reasons_en.append("High water need may stress rainfed fields")
                reasons_te.append("నీటి అవసరం ఎక్కువ; వర్షాధార పొలాల్లో కష్టం")
        elif p["water_need"] == "Low":
            if rainfed or (rain_7d is not None and rain_7d < 10):
                score += 8
                reasons_en.append("Low water demand fits dry/rabi conditions")
                reasons_te.append("తక్కువ నీటి అవసరంతో పొడి వాతావరణంలోనూ పండుతుంది")

        # Match live mandi price if available
        m_modal, m_count = None, 0
        mk = p["market_key"].lower()
        for k_name, (avg_p, cnt) in market_map.items():
            if mk in k_name:
                m_modal, m_count = avg_p, cnt
                score += 4
                break

        if current_crop and p["crop"].lower() in current_crop:
            score += 2

        score = max(35, min(98, score))
        fit = "High" if score >= 80 else "Medium" if score >= 62 else "Low"

        ranked.append(
            {
                "crop": p["crop"],
                "te": p["te"],
                "score": score,
                "fit": fit,
                "water_need": p["water_need"],
                "kc": p["kc"],
                "market_modal": m_modal,
                "market_mandis": m_count,
                "reason_en": ". ".join(reasons_en) + ". " + p["en_note"],
                "reason_te": ". ".join(reasons_te) + ". " + p["te_note"],
                "risks_en": p["risk_en"],
                "risks_te": p["risk_te"],
                "source": "FAO 56 + Open-Meteo" + (" + Agmarknet" if m_modal else ""),
            }
        )

    ranked.sort(key=lambda x: (-x["score"], x["crop"]))
    return {
        "season": {"en": season_en, "te": season_te},
        "weather": {
            "temp": temp,
            "rain_7d": rain_7d,
            "et0_7d": et0_7d,
            "source": weather.get("source") or "Open-Meteo",
        },
        "recommendations": ranked,
    }
