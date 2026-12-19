# Vignan AI 2.0

Next App Router serves the responsive screens behind a same-origin FastAPI proxy. SQLAlchemy stores users, farms, advice, alerts, decisions, delivery receipts, feedback and audit records. SQLite development uses an isolated database. Production accepts DATABASE_URL. The existing root .env supplies credentials. Google Identity Services uses the authorized JavaScript origin.

Public routes cover landing, sign-in, sign-up, reset, legal and recovery. Authenticated routes cover onboarding, home, weather, flood risk, cyclone, water, crops, assistant, alerts, settings and offline. Staff routes cover officer, composer, approvals and admin.

API groups under /api cover session, farm, forecast, alerts, advice, roles and monitoring. Use source timestamps and explicit unavailable states. The supplied PDF provides visual references. Numeric examples are excluded from live screens.
