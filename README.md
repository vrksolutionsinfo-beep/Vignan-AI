# Vignan AI 2.0

Run from the v2 directory with Node 22+ and Python 3.12+. This is an isolated installation. Existing accounts in the earlier version are separate. The local database is data/platform.db. An explicitly configured DATABASE_URL overrides it. Use postgresql+psycopg for PostgreSQL. The current geometry calculations use coordinates, with no PostGIS dependency.

## Start

Use a virtual environment. The backend loads v2/.env then the workspace .env. Keep secrets outside source control. Supply the public map and Windy settings in the workspace .env before the Next build. For a new installation copy .env.example to the parent .env, then fill applicable keys. Use HTTPS and APP_ENV=production for secure cookies. The first CORS_ORIGINS value sets the password reset link origin.

```powershell
python -m pip install -r backend/requirements.txt
python -m alembic -c backend/alembic.ini upgrade head
python scripts/create_admin.py
python -m uvicorn main:app --app-dir backend --port 8000 --no-access-log
```

Create the administrator once with a new email. Use the Administration page to assign roles. New signups are farmers.

In another terminal from v2 run the commands below. Open http://localhost:3000.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend start
```

For containers use `docker compose --env-file ../.env up --build`. The API requires persistent storage. Run one API worker for the scheduled screening job. Put the frontend behind an HTTPS reverse proxy, protect the API port, and exclude request bodies and query strings from logs.

## Data and accounts

- OpenWeather supplies three-hour intervals. Open-Meteo supplies hourly, daily, past and current forecasts and GloFAS simulated river discharge. Verify plan and commercial usage rights before deployment. The experimental flood index averages percentile ranks at weights 40%, 30%, 30% for daily predicted rain, preceding three-day rain and river flow. A score of 90 or above opens an officer draft only. This local screening rule needs validation. It does not measure flood probability.
- The water screen uses [FAO 56 Table 12](https://www.fao.org/4/x0490e/x0490e0b.htm) for 16 mid-season crops. Only single-valued coefficients and explicit growth stages are accepted. The estimate assumes all forecast rain is usable and omits soil storage and field losses. The displayed balance subtracts forecast precipitation from reference ET multiplied by the coefficient. Actual water requirements depend on field conditions. All other recommendations require officer review.
- MapTiler raster requests go through the API with MAPTILER_API_KEY and MAPTILER_APP_ORIGIN. OpenFreeMap is the fallback. NEXT_PUBLIC_MAP_STYLE_URL overrides the style. NEXT_PUBLIC_WINDY_API_KEY is a domain-restricted browser key.
- Copernicus public catalogue results identify recent Sentinel-1 acquisitions. Processed flood outlines, local terrain, water distance, groundwater and reservoir levels require separate verified data. NOAA IBTrACS provides archived tracks. IMD or APSDMA official warning ingestion requires approved access. NASA FIRMS requires a working MAP_KEY from the FIRMS API portal.
- Register Google OAuth JavaScript origins for both local frontend addresses. Use GOOGLE_CLIENT_ID or NEXT_PUBLIC_GOOGLE_CLIENT_ID for the Google Identity Services button. Existing users link Google from settings after password authentication.
- Obtain SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD from a STARTTLS mail service. For a new Web Push configuration, run `python scripts/setup_push.py CONTACT_EMAIL` from v2, substituting the responsible operator’s mailbox. This writes a new P-256 key pair and contact to the ignored v2/.env and refuses to replace existing credentials. Restart the API. Enable notifications in settings. Delivery statistics refer to in-app inboxes.
- In IBM Cloud, link a watsonx.ai Runtime service to the project. Supply WATSONX_URL, WATSONX_PROJECT_ID, WATSONX_API_KEY and WATSONX_MODEL_ID from the project and model catalogue. The assistant selects approved passages. Direct rainfall queries use retrieved forecasts.
- Missing provider data appears as unavailable. Data source health is per API process. Keep credentials and exact farm locations out of logs.

## Testing

Run `python -m pytest -q backend`, `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck` and `npm --prefix frontend test`. With the frontend running, install Playwright Chromium from frontend and run `npm run e2e` there. Set PLAYWRIGHT_CHANNEL=msedge for installed Edge. The browser test starts a separate temporary API on port 8012. It writes desktop and mobile screenshots under docs/screens. The screenshots contain isolated test identities and test advisories. No real push notifications are sent by these tests.

## Added in update 2: Crop Doctor, market prices and farmer tools

- Home has a promotions hero (admin: Promotions), explore tiles and a five-item bottom bar with a More sheet.
- Crop Doctor (`/doctor`): photo quality check, own ONNX model per crop behind a release gate, officer-review mode until a model passes, officer "Photo reviews", disease knowledge base with a two-person approval rule, outbreak clusters. See `ml/README.md`.
- Market prices (`/market`): Agmarknet via data.gov.in into our database twice daily. Needs `DATA_GOV_IN_API_KEY`. Verify `MARKET_RESOURCE_ID` against current data.gov.in documentation.
- Calendar, ledger, schemes, price alerts, notifications, data export and full account deletion (in app and at `/delete-account`).
- Play Store route: `docs/PLAY_STORE.md`.
- Not done yet: offline queue for new photo checks (viewing saved results works), Playwright flows for the new screens.
