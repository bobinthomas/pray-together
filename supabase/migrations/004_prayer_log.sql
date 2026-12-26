-- Private record of finished prayers, shown as the prayer garden.
create table public.prayer_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('rosary', 'novena_day')),
  mystery_set text check (mystery_set in ('joyful', 'sorrowful', 'glorious', 'luminous')),
  novena_id text,
  novena_day integer check (novena_day between 1 and 9),
  prayed_on date not null,
  dedupe_key text not null check (length(dedupe_key) <= 200),
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key),
  check (
    (kind = 'rosary' and mystery_set is not null and novena_id is null and novena_day is null)
    or (kind = 'novena_day' and mystery_set is null and novena_id is not null and novena_day is not null)
  )
);

alter table public.prayer_log enable row level security;
revoke all on public.prayer_log from anon, authenticated;
grant select, insert, delete on public.prayer_log to authenticated;

create policy "Users read own prayers" on public.prayer_log
  for select to authenticated using (auth.uid() = user_id);
create policy "Users add own prayers" on public.prayer_log
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users delete own prayers" on public.prayer_log
  for delete to authenticated using (auth.uid() = user_id);

alter table public.notification_prefs
  add column if not exists garden_enabled boolean not null default true;
