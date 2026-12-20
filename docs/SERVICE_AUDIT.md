# Vignan AI 2.0 | Engineering audit

**Readiness** Conditional prototype. Local photo screening for [five new crops](FIELD_CROP_RESULTS.md) and [rice](RICE_PILOT.md) gives bilingual first steps without an officer. Independent field validation is outstanding. See [credentials and remaining integrations](SETUP_CHECKLIST.md). See [demo, model plan and research](FIELD_DEMO.md).

See the [December results](REFINED_RESULTS.md) and [rehearsal](HACKATHON.md) for the latest changes. The inventory below records the initial audit and its follow-up.

## Evidence and root causes

Before the pilot, read-only aggregate inspection of data/jalaraksha.db found one pending photo, three active promotions, four scheme entries, no registered models, no approved knowledge entries and zero prices. No existing photo or account was modified. The local CSV datasets do not supply a labelled leaf photo benchmark. Configuration presence was checked without printing credentials. The verification section below distinguishes live checks from simulated tests and pending integrations.

The following inventory groups related screens. “Implemented” means source or tests establish a code path. It does not certify a live provider, every interaction or production readiness.

| Area | Finding | Required action or acceptance check |
|---|---|---|
| Landing, navigation, EN/TE, offline, errors | Service destination links, local fonts and responsive navigation exist. Some errors come directly from English API messages. | Check keyboard focus, 320 px Telugu wrapping, large text, slow networks, unavailable vs zero values and sign-up destination. |
| Sign-up, login, session, Google, profile | Password and mocked OAuth flows covered. Real Google consent unverified. | Register exact origin and callback. Test first-time, linked, declined and expired sessions. |
| Reset and public deletion | SMTP fields empty. A successful request alone cannot show delivery. | Set STARTTLS host, port, user, password and first CORS origin. Test link expiry, replay and deletion with staging accounts. |
| Farm setup and settings | Crop and growth stage are free text. Exact stage and crop spelling affect functionality. | Add controlled bilingual choices with an unknown option. Test GPS refusal, manual entry and farm changes. |
| Home and promotions | Shortcuts and managed banners exist. Data panels require independent feeds. | Lead with one time-sensitive field action. Suppress empty promotions. Keep timestamps visible. |
| Weather and maps | Open-Meteo supplies daily and historical values. OpenWeather intervals alone cannot drive ET. Maps, Windy, fires and satellite layers have separate dependencies. | Verify provider responses, units, dates, usage rights and domain restrictions at the venue. Check the text view when tiles fail. |
| Water | Mid-season daily estimates now convert hectares to litres. Links now open official Andhra Pradesh groundwater and reservoir dashboards. Automatic readings remain unavailable. | Confirm stage, coefficient and local station data. Do not treat a missing forecast as zero. Show rainfall assumptions and carry-over limitations. |
| Flood and cyclone | Experimental rainfall and simulated river ranks generate an index. Archived tracks and satellite scenes cannot show current flood extent. | Ingest [IMD district warnings](https://mausam.imd.gov.in/imd_latest/contents/api.pdf), match districts, enforce expiry and measure false alarms. Keep official warnings distinct. |
| Crop advice | Personalized recommendations depend on approved records. Added a self-directed field plan when empty. | Validate a local season, crop, soil and water suitability matrix before offering automatic rankings. |
| Crop Doctor and history | Missing model originally sent every upload to review. Uncertain photos were also queued. No-model and failed inference now return private uncertainty. The development pilot now screens rice, tomato, cotton, maize, groundnut and chilli images automatically. A manual guide also compares rice and tomato symptoms and offers general checks for other crops. | Supply an evaluated model plus approved matching bilingual guidance. Test gallery, camera, unclear inputs, healthy and unknown classes. Pilot results and manual guidance are explicitly separated. |
| Evidence and consent | Weather moved from upload to optional evidence. Location may be added. Feedback alone no longer queues photos. | Verify denial and printout. Review staff can read shared records, including evidence. Add staff district scoping and audit access. No insurance filing. |
| Assistant | Direct rain answers use forecasts. Local answers cover symptoms, last scan, tasks, market and water navigation. Watson passage selection is optional and off by default. An API key cannot create absent recommendations. | Publish bilingual material, test unsupported questions and retain safe limits on chemical instructions. |
| Market, detail, alerts, units and pinned crops | Automatic sync needs DATA_GOV_IN_API_KEY. Admin CSV import validates real price data and prevents duplicate imports. Parser and alert logic tested on fixtures. | Obtain [government market feed](https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity) access, confirm resource ID, state and variety, ₹ per quintal vs kg, freshness and idempotent import. |
| Calendar and ledger | Manual tasks and transactions have backend coverage. Farmers can schedule three inspection tasks directly. Longer automatic seasonal plans require crop templates and sowing date. | Seed regional templates. Reconcile edits and deletion against hand totals. Test reminder delivery in IST. |
| Schemes | Four entries do not establish current eligibility. | Verify official links, criteria, timestamps and translations before judging. |
| Alerts, inbox, offline feedback, push | In-app receipt and Web Push are separate. VAPID settings empty. | Set VAPID pair and contact, HTTPS and permission. Test reconnect, locked phone, denial and duplicates. |
| Officer, compose, approvals, export | Moderated public advisories and screening drafts intentionally retained. | Check closing dates, recipient counts, permissions and export minimization. Avoid automatically broadcasting model results. |
| Expert queue, outbreaks and knowledge | Optional request now gates queue, answers and media access. Existing unrequested pending records are hidden from queue. Answered records remain available to reviewers. Clusters require three farmers. | Test small-village privacy, publication history, Telugu approval and withdrawal of training consent. |
| Admin, models, promotions and ingestion | Model gate relies on entered metrics. Role and promotion controls present. | Compare model file to evaluation output, test rollback, protect last admin, review logs and run one scheduler. |
| Privacy, account export, deletion, PWA | Data spans database, uploads, browser and training exports. New uploads require network. | Test account switch offline, backup expiry, removal of derived files, reinstall, stale cache and recovery. |

## Changes and release risks

- backend/rice.py, backend/field_crops.py and backend/rice_pilot implement the classifiers and advice. backend/growth.py limits staff access, validates model outputs and handles unavailable inference. backend/test_growth.py checks the optional sharing boundary. Training permission remains independent.
- frontend/src/app/growth.tsx adds observation-based guidance before and after upload. Optional sharing discloses access. Unsupported crop names return no prediction. Selecting a supported crop with the wrong photo can still yield a false match.
- frontend/src/app/farmer.tsx and lib.ts add net volume and planning links. backend/main.py replaces the generic assistant referral with self-service destinations.
- The environment and local data directories are ignored by Git. Keep production secrets in deployment settings. The frontend configuration now reads v2/.env locally. Check settings before packaging.
- Backend test fixtures and the isolated preview API must stay separate from real accounts. Browser weather is synthetic for repeatability. Browser results cannot establish live weather coverage.

## Verification after the pilot update

- 35 FastAPI and Python tests passed. These include real photos of all six crops, Telugu crop input, nonchemical bilingual guidance, mixed-image rejection, production isolation, private image authorization, the existing model gate, accounting, market fixtures and role checks.
- TypeScript, ESLint, four Vitest cases and the optimized Next build passed. The browser tests for offline recovery and public bilingual navigation passed. Guest session responses are simulated in those checks. The third browser suite passed on rerun with native multipart forwarding. It exercised sign-up, farm setup, estimated water volume, unsupported crop guidance, real uploads and advice for all six crops, staff approvals, offline feedback and admin navigation. It also checked English and Telugu overflow across the route inventory. This does not exercise every button on every device.
- A live test using Vijayawada city coordinates returned seven daily Open-Meteo ET values, 40 OpenWeather intervals, GloFAS screening inputs, three Copernicus acquisition dates, one active and 45 historical NOAA North Indian Ocean tracks, and a MapTiler PNG. These counts are a snapshot, not a warning or a guarantee of current conditions.
- The old keyed fire feed returned HTTP 400. The regional layer now uses the public NOAA-20 CSV. A live Vijayawada request returned a valid recent regional timestamp. The IBM IAM token request succeeded. Optional cloud inference, Google consent, actual SMTP delivery, real Web Push and live market ingestion were not verified.
- See the [five-crop evaluation](FIELD_CROP_RESULTS.md) and [rice evaluation](RICE_PILOT.md) for error patterns and validation gaps. No private farm or account was needed for these checks.
