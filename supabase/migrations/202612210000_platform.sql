-- Platform baseline for a fresh Supabase database.

set local search_path = public;

CREATE TABLE IF NOT EXISTS accounts (
	id SERIAL NOT NULL,
	email VARCHAR NOT NULL,
	name VARCHAR NOT NULL,
	password VARCHAR,
	google VARCHAR,
	role VARCHAR NOT NULL,
	farm JSON,
	key VARCHAR,
	PRIMARY KEY (id),
	UNIQUE (email),
	UNIQUE (google),
	UNIQUE (key)
);

alter table public.accounts enable row level security;

revoke all on public.accounts from public, anon, authenticated;

CREATE TABLE IF NOT EXISTS items (
	id SERIAL NOT NULL,
	kind VARCHAR,
	owner INTEGER,
	state VARCHAR,
	unique_key VARCHAR,
	data JSON NOT NULL,
	at VARCHAR,
	PRIMARY KEY (id),
	UNIQUE (unique_key)
);

CREATE INDEX IF NOT EXISTS ix_items_kind ON items (kind);

CREATE INDEX IF NOT EXISTS ix_items_owner ON items (owner);

alter table public.items enable row level security;

revoke all on public.items from public, anon, authenticated;

CREATE TABLE IF NOT EXISTS prices (
	id SERIAL NOT NULL,
	day VARCHAR NOT NULL,
	state VARCHAR,
	district VARCHAR,
	market VARCHAR NOT NULL,
	commodity VARCHAR NOT NULL,
	variety VARCHAR,
	min_price FLOAT,
	max_price FLOAT,
	modal_price FLOAT,
	arrivals FLOAT,
	source VARCHAR,
	fetched VARCHAR,
	PRIMARY KEY (id),
	CONSTRAINT one_price UNIQUE (day, market, commodity, variety)
);

CREATE INDEX IF NOT EXISTS ix_prices_commodity ON prices (commodity);

CREATE INDEX IF NOT EXISTS ix_prices_day ON prices (day);

CREATE INDEX IF NOT EXISTS ix_prices_district ON prices (district);

CREATE INDEX IF NOT EXISTS ix_prices_state ON prices (state);

alter table public.prices enable row level security;

revoke all on public.prices from public, anon, authenticated;

CREATE TABLE IF NOT EXISTS deliveries (
	uid INTEGER NOT NULL,
	aid INTEGER NOT NULL,
	opened VARCHAR,
	acknowledged VARCHAR,
	pushed VARCHAR,
	PRIMARY KEY (uid, aid),
	FOREIGN KEY(uid) REFERENCES accounts (id),
	FOREIGN KEY(aid) REFERENCES items (id)
);

alter table public.deliveries enable row level security;

revoke all on public.deliveries from public, anon, authenticated;

CREATE TABLE IF NOT EXISTS tickets (
	token VARCHAR NOT NULL,
	uid INTEGER,
	purpose VARCHAR,
	expires INTEGER,
	PRIMARY KEY (token),
	FOREIGN KEY(uid) REFERENCES accounts (id)
);

alter table public.tickets enable row level security;

revoke all on public.tickets from public, anon, authenticated;
