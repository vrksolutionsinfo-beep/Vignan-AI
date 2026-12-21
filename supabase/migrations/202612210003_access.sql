-- The app authenticates with server-issued, hashed session tickets. Browser roles
-- have no direct access to credentials, profiles, photos or application state.
revoke all privileges on public.accounts, public.tickets, public.items,
 public.deliveries, public.prices from public, anon, authenticated;
alter table public.accounts enable row level security;
alter table public.tickets enable row level security;
create index if not exists tickets_expiry on public.tickets(expires);
create index if not exists items_owner_kind on public.items(owner,kind,id desc);
create index if not exists deliveries_alert on public.deliveries(aid);
