# Vignan AI on Supabase Postgres

## Runtime

Next.js serves the browser and the API from the same origin. The route in `frontend/src/app/api/[...path]/route.ts` calls the Node modules in `frontend/server`. There is no FastAPI proxy. The Node worker handles reminders, market ingestion, delivery attempts and screening. Only the model files in `backend/rice_pilot` are required from the old backend for the development classifiers. Neither the server nor the worker imports Python. The Python code remains available for offline training and regression comparisons.

Authentication and photos use private application tables in Supabase Postgres. Accounts and tickets retain their existing names in the public schema for compatibility. Row level security is enabled and direct table grants to public, anon and authenticated are revoked. The server uses the configured database connection, which has elevated privileges. Restrict it to trusted server environments. The server validates the role and ownership on each request. The browser receives an HTTP-only session cookie. Only its SHA-256 digest is persisted. Password hashes use Argon2id. Google sign-in verifies the issuer, audience, expiry, nonce and verified email. Matching an existing account by email alone cannot link a Google identity.

The private `vignan.photos` table contains JPEG bytes keyed to the check and cascades on deletion. An agriculture officer or admin can view a photo only after review was requested or answered. Only officer-verified labels with training consent appear in the dataset manifest. Database backups must therefore cover the photos as well as the rest of the application.

## Configuration

Use Node 22.13 or later with npm. Copy `.env.example` to the root `.env` for a fresh installation. Preserve any existing environment. Supply the Supabase Postgres URL as DATABASE_URL, with special characters in credentials URL-encoded. Use the project connection or its pooler. The client verifies TLS with the bundled [Supabase production CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt). Renew this certificate before April 2031. Keep it in the frontend working directory.

Set CORS_ORIGINS to a comma-separated list of permitted frontend origins. The first origin is used for recovery links. For a public deployment require HTTPS, set APP_ENV=production, and use a reverse proxy that excludes cookies, query strings and payloads from logs. Set the Google callback to the same site's `/api/google/callback`. Password recovery and emailed account deletion need SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD. Reset and deletion links keep the token in the URL fragment. Push delivery needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT. Market sync needs DATA_GOV_IN_API_KEY. The local assistant runs without a cloud service.

## Install and run

From the repository root run the following for a new project. Back up an existing project before applying schema changes.

```powershell
npm --prefix frontend ci --ignore-scripts
npm --prefix frontend run db:migrate
npm --prefix frontend run db:check
npm --prefix frontend run build
npm --prefix frontend start
```

Run `npm --prefix frontend run worker` in a second terminal, or use `docker compose up --build` for both services after migration. Run one worker. It checks pending notifications each minute, processes reminders from 07:00 India time, fetches market data in the 12:30 and 18:30 windows, and prepares screening drafts every six hours. Officers must approve drafts before delivery. The optional POST /api/jobs hook requires a bearer token matching CRON_SECRET. Leave it unset if unused. Production crop inference uses validated, registered ONNX files mounted at MODELS_DIR. The development pilots are disabled with APP_ENV=production.

The migration command applies the SQL files from `supabase/migrations` inside a transaction. It skips the existing baseline and farmer function when present, seeds the bundled schemes and promotions only when empty, and checks references to legacy uploads. It copies only linked files from `data/artifacts/uploads`. Keep originals until backup and verification are complete. It does not import arbitrary SQLite accounts or unrelated files. The existing Vignan project already held the live accounts, market data and all seven local platform items. The differing remote promotion counters were retained. Both linked photos were copied. Supabase CLI migration history is separate from this direct SQL installer.

All public signups are farmers. A trusted database operator can create the first administrator with `npm --prefix frontend run db:admin` after setting ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD in a temporary operator environment. Use a new verified address and a unique password of at least 16 characters. Clear those variables afterwards. The command refuses to reuse an existing email or create a second administrator. Subsequent role changes use the administration screen. No existing role was changed during migration.

## Verification

```powershell
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run integration
npm --prefix frontend run build
$env:PLAYWRIGHT_CHANNEL = "msedge"
npm --prefix frontend run e2e
```

The integration and browser workflows use a fresh in-memory PostgreSQL database with the same migrations. Playwright starts the production build on loopback port 3119 and a separate test API on port 8012. The weather fixture is isolated from real farms. For a read-only HTTP check of the configured project and the public weather feed run `node tests/live-smoke.mjs` from frontend after building. It uses port 3121. The legacy pytest suite is independent of this runtime.
