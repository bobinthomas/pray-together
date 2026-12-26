-- PrayTogether on D1.
-- Times are text in UTC, always written as 2026-12-26T18:30:00.000Z, so they sort and compare as text.
-- Yes and no are 1 and 0.

create table users (
  id text primary key,
  google_id text not null unique,
  email text not null,
  display_name text not null,
  parish text,
  timezone text not null default 'UTC',
  onboarding_complete integer not null default 0,
  created_at text not null
);

-- Only the hash of the sign-in token is kept.
create table logins (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at text not null
);
create index logins_expiry on logins(expires_at);

create table groups (
  id text primary key,
  name text not null,
  description text,
  type text not null check (type in ('rosary', 'general')),
  visibility text not null check (visibility in ('public', 'private')),
  location_type text not null check (location_type in ('virtual', 'physical')),
  location_details text,
  languages text not null,
  created_by text not null references users(id) on delete cascade,
  created_at text not null
);
create index groups_public on groups(visibility, created_at);

create table group_members (
  group_id text not null references groups(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  role text not null check (role in ('member', 'leader', 'admin')),
  joined_at text not null,
  primary key (group_id, user_id)
) without rowid;
create index group_members_user on group_members(user_id);

create table invites (
  token text primary key,
  group_id text not null references groups(id) on delete cascade,
  created_by text not null references users(id) on delete cascade,
  expires_at text not null
);

create table schedules (
  id text primary key,
  group_id text not null references groups(id) on delete cascade,
  title text not null,
  start_at text not null,
  duration_minutes integer not null check (duration_minutes between 5 and 1440),
  timezone text not null,
  recurrence text not null check (recurrence in ('none', 'daily', 'weekly')),
  created_by text not null references users(id) on delete cascade,
  created_at text not null,
  -- Sessions exist up to here. Empty when the schedule does not repeat.
  filled_until text
);
create index schedules_group on schedules(group_id, start_at);
create index schedules_fill on schedules(filled_until) where filled_until is not null;

create table sessions (
  id text primary key,
  group_id text not null references groups(id) on delete cascade,
  schedule_id text references schedules(id) on delete cascade,
  -- The day in the schedule's own time zone. A schedule has one session a day.
  local_date text not null,
  title text not null,
  starts_at text not null,
  ends_at text not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  leader_id text references users(id) on delete set null,
  guided_audio_url text,
  unique (schedule_id, local_date)
);
create index sessions_group on sessions(group_id, ends_at);
create index sessions_start on sessions(starts_at);

create table session_participants (
  session_id text not null references sessions(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  joined_at text not null,
  primary key (session_id, user_id)
) without rowid;

create table intentions (
  id text primary key,
  group_id text not null references groups(id) on delete cascade,
  -- Empty for an anonymous intention, so nobody can look up who wrote it.
  author_id text references users(id) on delete set null,
  content text not null,
  is_anonymous integer not null,
  prayed_count integer not null default 0,
  is_hidden integer not null default 0,
  is_reported integer not null default 0,
  created_at text not null
);
create index intentions_group on intentions(group_id, created_at);

create table prefs (
  user_id text primary key references users(id) on delete cascade,
  reminder_30 integer not null default 1,
  reminder_10 integer not null default 1,
  daily_prompt integer not null default 1,
  daily_prompt_time text not null default '18:00',
  garden_enabled integer not null default 1,
  push_subscription text,
  -- When the next daily reminder is due. Empty when none should come.
  next_daily_at text
);
create index prefs_daily on prefs(next_daily_at) where next_daily_at is not null;

-- Reminders already sent, so nobody gets the same one twice.
create table sent_reminders (
  user_id text not null references users(id) on delete cascade,
  key text not null,
  created_at text not null,
  primary key (user_id, key)
) without rowid;
create index sent_reminders_age on sent_reminders(created_at);

-- Private record of finished prayers, shown as the prayer garden.
create table prayer_log (
  id integer primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('rosary', 'novena_day')),
  mystery_set text check (mystery_set in ('joyful', 'sorrowful', 'glorious', 'luminous')),
  novena_id text,
  novena_day integer check (novena_day between 1 and 9),
  prayed_on text not null,
  dedupe_key text not null,
  unique (user_id, dedupe_key),
  check (
    (kind = 'rosary' and mystery_set is not null and novena_id is null and novena_day is null)
    or (kind = 'novena_day' and mystery_set is null and novena_id is not null and novena_day is not null)
  )
);
