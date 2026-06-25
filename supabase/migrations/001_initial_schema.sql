-- PrayTogether initial schema

create extension if not exists "pgcrypto";

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  parish text,
  timezone text not null default 'UTC',
  avatar_url text,
  phone text,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Groups
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  type text not null default 'rosary' check (type in ('rosary', 'general')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  location_type text not null default 'virtual' check (location_type in ('virtual', 'physical')),
  location_details text,
  languages text[] not null default '{en}',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Group members
create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'leader', 'admin')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

-- Schedules
create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null,
  recurrence_rule text,
  start_at timestamptz not null,
  duration_minutes integer not null default 30,
  timezone text not null,
  google_event_id text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Sessions
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  schedule_id uuid references public.schedules(id) on delete set null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  mode text not null default 'async' check (mode in ('live', 'async')),
  livekit_room_name text,
  leader_id uuid references public.profiles(id) on delete set null,
  guided_audio_url text,
  participant_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Session participants
create table public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (session_id, user_id)
);

-- Intentions
create table public.intentions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  content text not null,
  is_anonymous boolean not null default false,
  prayed_count integer not null default 0,
  is_hidden boolean not null default false,
  is_reported boolean not null default false,
  created_at timestamptz not null default now()
);

-- Invites
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  group_id uuid not null references public.groups(id) on delete cascade,
  expires_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Notification preferences
create table public.notification_prefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  reminder_30 boolean not null default true,
  reminder_10 boolean not null default true,
  daily_prompt boolean not null default true,
  daily_prompt_time time not null default '18:00',
  push_subscription jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index idx_groups_visibility on public.groups(visibility);
create index idx_group_members_user on public.group_members(user_id);
create index idx_sessions_starts_at on public.sessions(starts_at);
create index idx_sessions_group on public.sessions(group_id);
create index idx_intentions_group on public.intentions(group_id);
create index idx_invites_token on public.invites(token);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Friend'),
    coalesce(new.raw_user_meta_data->>'timezone', 'UTC')
  );
  insert into public.notification_prefs (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.schedules enable row level security;
alter table public.sessions enable row level security;
alter table public.session_participants enable row level security;
alter table public.intentions enable row level security;
alter table public.invites enable row level security;
alter table public.notification_prefs enable row level security;

-- Helper: is group member
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = auth.uid()
  );
$$;

create or replace function public.is_group_leader(gid uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = auth.uid() and role in ('leader', 'admin')
  );
$$;

-- Profiles policies
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select to authenticated using (true);

create policy "Users can update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

-- Groups policies
create policy "Public groups are viewable"
  on public.groups for select to authenticated
  using (visibility = 'public' or public.is_group_member(id));

create policy "Authenticated users can create groups"
  on public.groups for insert to authenticated with check (auth.uid() = created_by);

create policy "Leaders can update groups"
  on public.groups for update to authenticated using (public.is_group_leader(id));

-- Group members policies
create policy "Members can view group membership"
  on public.group_members for select to authenticated
  using (public.is_group_member(group_id) or exists (
    select 1 from public.groups g where g.id = group_id and g.visibility = 'public'
  ));

create policy "Users can join groups"
  on public.group_members for insert to authenticated with check (auth.uid() = user_id);

create policy "Users can leave groups"
  on public.group_members for delete to authenticated using (auth.uid() = user_id);

create policy "Leaders can manage members"
  on public.group_members for update to authenticated using (public.is_group_leader(group_id));

-- Schedules policies
create policy "Members can view schedules"
  on public.schedules for select to authenticated using (public.is_group_member(group_id));

create policy "Leaders can manage schedules"
  on public.schedules for insert to authenticated with check (public.is_group_leader(group_id));

create policy "Leaders can update schedules"
  on public.schedules for update to authenticated using (public.is_group_leader(group_id));

create policy "Leaders can delete schedules"
  on public.schedules for delete to authenticated using (public.is_group_leader(group_id));

-- Sessions policies
create policy "Members can view sessions"
  on public.sessions for select to authenticated using (public.is_group_member(group_id));

create policy "Leaders can manage sessions"
  on public.sessions for insert to authenticated with check (public.is_group_leader(group_id));

create policy "Leaders can update sessions"
  on public.sessions for update to authenticated using (public.is_group_leader(group_id) or public.is_group_member(group_id));

-- Session participants
create policy "Members can view participants"
  on public.session_participants for select to authenticated
  using (exists (
    select 1 from public.sessions s
    where s.id = session_id and public.is_group_member(s.group_id)
  ));

create policy "Members can join sessions"
  on public.session_participants for insert to authenticated with check (auth.uid() = user_id);

create policy "Members can update own participation"
  on public.session_participants for update to authenticated using (auth.uid() = user_id);

-- Intentions policies
create policy "Members can view intentions"
  on public.intentions for select to authenticated
  using (public.is_group_member(group_id) and is_hidden = false);

create policy "Members can post intentions"
  on public.intentions for insert to authenticated
  with check (public.is_group_member(group_id));

create policy "Authors and leaders can update intentions"
  on public.intentions for update to authenticated
  using (auth.uid() = author_id or public.is_group_leader(group_id) or public.is_group_member(group_id));

-- Invites policies
create policy "Leaders can manage invites"
  on public.invites for all to authenticated using (public.is_group_leader(group_id));

create policy "Anyone authenticated can read invite by token"
  on public.invites for select to authenticated using (true);

-- Notification prefs
create policy "Users manage own notification prefs"
  on public.notification_prefs for all to authenticated using (auth.uid() = user_id);

-- Realtime
alter publication supabase_realtime add table public.sessions;
