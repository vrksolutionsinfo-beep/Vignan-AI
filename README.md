# Vignan AI 2.0

The Next.js application serves the UI and the same-origin API. Supabase Postgres stores accounts, sessions, application records, market prices and private photos. The scheduled worker runs on Node.js. No Python service, SQLite database or local upload directory is needed at runtime.

## Start

Use Node 22.13+ or Node 24. Create a root `.env` from `.env.example` for a new installation. Provide a server-only Supabase PostgreSQL connection in DATABASE_URL and set CORS_ORIGINS to the permitted site origins. Set APP_ENV=production for HTTPS deployments. See [Supabase setup](docs/SUPABASE.md) for permissions, data import and verification.

```powershell
npm --prefix frontend ci --ignore-scripts
npm --prefix frontend run db:migrate
npm --prefix frontend run build
npm --prefix frontend start
```

Run `npm --prefix frontend run worker` in a separate terminal for scheduled tasks. After database setup, `docker compose up --build` runs both processes. For local development use `npm --prefix frontend run dev`. The default site is http://localhost:3000. Use HTTPS for public deployments and omit request bodies, cookies and query strings from logs.

## Crop Doctor photo screening

In the development app, sign in and go to /doctor. Choose tomato, chilli, cotton, groundnut, maize or rice and upload a clear leaf photo. A supported match includes symptoms and immediate nonchemical steps in English and Telugu. No officer or third-party inference key is required. If the result is uncertain, follow the photo tips and compare symptoms. Sharing is optional.

- [Five-crop results and sample photos](docs/FIELD_CROP_RESULTS.md) and [rice results](docs/RICE_PILOT.md)
- [Service audit](docs/SERVICE_AUDIT.md), [credentials checklist](docs/SETUP_CHECKLIST.md) and [90-second demo](docs/FIELD_DEMO.md)

Keep backend/rice_pilot with the app. The experimental classifiers are disabled in production. Review the [dataset credits and licence restrictions](backend/rice_pilot/NOTICE.md) before redistribution.
## Data and accounts

- OpenWeather supplies three-hour intervals. Open-Meteo supplies hourly, daily, past and current forecasts and GloFAS simulated river discharge. Verify plan and commercial usage rights before deployment. The experimental flood index averages percentile ranks at weights 40%, 30%, 30% for daily predicted rain, preceding three-day rain and river flow. A score of 90 or above opens an officer draft only. This local screening rule needs validation. It does not measure flood probability.
- The water screen uses [FAO 56 Table 12](https://www.fao.org/4/x0490e/x0490e0b.htm) for 16 mid-season crops. Only single-valued coefficients and explicit growth stages are accepted. The estimate assumes all forecast rain is usable and omits soil storage and field losses. The displayed balance subtracts forecast precipitation from reference ET multiplied by the coefficient. Actual water requirements depend on field conditions. All other recommendations require officer review.
- Public weather uses a local relief map and Open-Meteo. Signed-in maps use key-free OpenFreeMap. See [Portal design and data](docs/PORTAL.md).
- Copernicus public catalogue results identify recent Sentinel-1 acquisitions. Processed flood outlines, local terrain, water distance, groundwater and reservoir levels require separate verified data. NOAA IBTrACS provides archived tracks. IMD or APSDMA official warning ingestion requires approved access. The public South Asia NOAA-20 FIRMS feed supplies the regional layer without a key.
- Register Google OAuth JavaScript origins for both local frontend addresses. Use GOOGLE_CLIENT_ID or NEXT_PUBLIC_GOOGLE_CLIENT_ID for the Google Identity Services button. Existing users link Google from settings after password authentication.
- Configure a STARTTLS mail service using SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD. Web Push needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on both server and worker.
- Assistant questions are handled locally. Weather questions can retrieve forecast data. No external AI service or key is required.
- Missing provider data appears as unavailable. Data source health is per API process. Keep credentials and exact farm locations out of logs.

## Testing

Run lint, typecheck, Vitest and the isolated PostgreSQL integration test with the npm commands in [Supabase setup](docs/SUPABASE.md). Build before Playwright. It starts a dedicated production frontend on port 3119 and an isolated Node API on port 8012. Set PLAYWRIGHT_CHANNEL=msedge to use Edge. The original Python tests remain available as a separate regression reference.


## Added in update 2: Crop Doctor, market prices and farmer tools

- Home has a promotions hero (admin: Promotions), explore tiles and a five-item bottom bar with a More sheet.
- Crop Doctor (`/doctor`): photo quality check, own ONNX model per crop behind a release gate, private symptom guidance when a model is unavailable and optional photo sharing, officer "Photo reviews", disease knowledge base with a two-person approval rule, outbreak clusters. See `ml/README.md`.
- Market prices (`/market`): Agmarknet via data.gov.in into our database twice daily. Needs `DATA_GOV_IN_API_KEY`. Verify `MARKET_RESOURCE_ID` against current data.gov.in documentation.
- Calendar, ledger, schemes, price alerts, notifications, data export and full account deletion (in app and at `/delete-account`).
- Play Store route: `docs/PLAY_STORE.md`.
- Not done yet: offline queue for new photo checks (viewing saved results works), complete Playwright coverage of all service actions.
