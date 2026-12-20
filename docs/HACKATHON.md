# Vignan AI · a farmer's 90-second decision

## Before judging

Use a local development server and a demonstration account. Keep real farm and account details off the projector. The pilot models run on this computer. A phone must be able to reach the server for uploads. Internet is required for current weather, maps and external data. Keep the application on localhost for this rehearsal.

From v2, with the installed environment, run the following check. It uses a temporary database and photo store, disables outbound email, push and paid chat, submits the six selected photographs, opens the assistant, schedules tasks and imports historical prices. It does not add anything to the live database.

```powershell
.venv/Scripts/python.exe -X utf8 scripts/hackathon_check.py
```

If the local app is already running, open [Vignan AI](http://127.0.0.1:3000). After a reboot, run the API and built frontend in separate terminals from v2.

```powershell
.venv/Scripts/python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log
```

```powershell
npm --prefix frontend start -- -H 127.0.0.1 -p 3000
```

Use APP_ENV=development, RICE_PILOT=1 and FIELD_CROP_PILOT=1. Keep ENABLE_WATSONX=0. A registered model for the same crop takes precedence over the experimental bundle. Use [setup details](SETUP_CHECKLIST.md) for external services.

## On stage

1. **0–20 seconds** Show a demo farm at a known crop stage. Open [Water](http://127.0.0.1:3000/water). Show the date, source, rain and reference evapotranspiration. For groundnut at mid-season, enter the measured area. Explain the weather assumptions. Report estimated litres. Water saved needs a meter and a baseline.
2. **20–45 seconds** Open [Crop Doctor](http://127.0.0.1:3000/doctor), choose Groundnut and upload [early leaf spot](crop-examples/Groundnut-early_leaf_spot.jpg). Show signs to inspect, immediate actions, the reference and Telugu. The [six examples](CropDoctor-examples.zip) were selected from successful uploads. Tell judges this is a demonstration sample.
3. **45–65 seconds** Open [Assistant](http://127.0.0.1:3000/assistant), choose My last scan, and demonstrate how the answer retrieves that account's result. Explain the uncertainty response for unsupported or unclear images. Photos stay on the app server unless separately shared with a reviewer.
4. **65–80 seconds** Open [Calendar](http://127.0.0.1:3000/calendar). Schedule the three field checks and show the due dates. The schedule supports observations. It does not prescribe treatment or irrigation.
5. **80–90 seconds** Show the [paired evaluation](REFINED_RESULTS.md). Groundnut returned 262 correct results, seven incorrect and 36 uncertain on 305 attempts. Name one known error. Four early leaf spot photos resembled healthy leaves. Explain how the next field trial will measure errors by farm and camera.

## Data and fallback plan

- Keep the sample images extracted before presenting. If internet fails, keep the local API and frontend running. Demonstrate photo screening, last scan and tasks. State which weather information is unavailable. New uploads require connection to the local API.
- [Andhra Pradesh historical prices](AP-market-HISTORICAL-July-2026.csv) contain 1,029 selected market and variety records from 27–29 July 2026 in rupees per quintal. They are for a disposable demo database only. The rehearsal checks the stale warning. For fresh prices use a verified government CSV or a data.gov.in key. The historical archive is excluded from automatic ingestion and the user database.
- Mandi price data via [KrashiMitra](https://github.com/kunal-rajput-317/mandi-data), sourced from [Agmarknet through data.gov.in](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi). The file selects Andhra Pradesh, removes ambiguous duplicate market, commodity, variety and day records, filters invalid ranges, and converts dates and column names for the importer. Original snapshots are [27 July](https://github.com/kunal-rajput-317/mandi-data/blob/main/data/2026/07/2026-07-27.csv), [28 July](https://github.com/kunal-rajput-317/mandi-data/blob/main/data/2026/07/2026-07-28.csv) and [29 July](https://github.com/kunal-rajput-317/mandi-data/blob/main/data/2026/07/2026-07-29.csv).
- The public NASA FIRMS layer uses NOAA-20 observations from the preceding 24 hours within a box extending 0.25° in each direction from the selected location. The timestamp is the latest observed regional detection. An empty nearby list cannot establish safety. Current emergency instructions must come from official services.
- Keep the [dataset credits](../backend/rice_pilot/NOTICE.md) with the demo. Confirm the cotton noncommercial terms and PlantVillage licence before external distribution. Model approval for public deployment needs independent field testing and agronomic review.

