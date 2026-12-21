create table if not exists vignan.photos (
  name text primary key,
  check_id integer not null references public.items(id) on delete cascade,
  jpeg bytea not null,
  constraint valid_name check (name ~ '^[a-zA-Z0-9_-]+[.]jpg$')
);
create index if not exists photos_check_id on vignan.photos(check_id);
alter table vignan.photos enable row level security;
revoke all on vignan.photos from public, anon, authenticated;
