-- Reminders before sessions and once a day, and table access for new projects.

-- 1. New Supabase projects no longer give apps access to tables by themselves.
-- Row level security still decides which rows each person can use.
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.groups to authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.schedules to authenticated;
grant select, insert, update on public.sessions to authenticated;
grant select, insert, update on public.session_participants to authenticated;
grant select, insert, update on public.intentions to authenticated;
grant select, insert, update, delete on public.invites to authenticated;
grant select, insert, update, delete on public.notification_prefs to authenticated;

-- 2. Reminders already sent, so nobody gets the same one twice.
create table public.sent_reminders (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.sent_reminders enable row level security;
revoke all on public.sent_reminders from anon, authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;

-- 3. Pick the reminders that are due now and mark them as sent, in one step.
-- A reminder can be up to 5 minutes late, in case a check was missed.
create or replace function public.claim_due_reminders(
  p_now timestamptz default now(),
  p_limit integer default 500
)
returns table (user_id uuid, key text, kind text, title text, url text, subscription jsonb)
language sql
security definer set search_path = ''
as $$
  with old as (
    delete from public.sent_reminders s where s.created_at < now() - interval '3 days'
  ),
  before_session as (
    select np.user_id, r.kind, s.title, s.id as session_id, s.starts_at, np.push_subscription
    from public.sessions s
    cross join (values ('before30', interval '30 minutes'), ('before10', interval '10 minutes'))
      as r(kind, ahead)
    join public.group_members gm on gm.group_id = s.group_id
    join public.notification_prefs np on np.user_id = gm.user_id
    where s.status = 'scheduled'
      and np.push_subscription is not null
      and case r.kind when 'before30' then np.reminder_30 else np.reminder_10 end
      and s.starts_at <= p_now + r.ahead
      and s.starts_at > p_now + r.ahead - interval '5 minutes'
  ),
  local_time as (
    select np.user_id, np.push_subscription, np.daily_prompt_time,
      -- People can store any text as their time zone. An unknown one counts as UTC.
      p_now at time zone coalesce(tz.name, 'UTC') as local_now
    from public.notification_prefs np
    join public.profiles p on p.id = np.user_id
    left join pg_catalog.pg_timezone_names tz on tz.name = p.timezone
    where np.daily_prompt and np.push_subscription is not null
  ),
  daily as (
    select l.user_id, l.push_subscription, l.local_now,
      -- The latest prompt time that has passed, today or yesterday.
      l.local_now::date + l.daily_prompt_time
        - case when l.daily_prompt_time > l.local_now::time then interval '1 day' else interval '0' end
        as due_at
    from local_time l
  ),
  due as (
    select b.user_id,
      b.kind || ':' || b.session_id || ':' || extract(epoch from b.starts_at)::bigint as key,
      b.kind, b.title, '/sessions/' || b.session_id as url, b.push_subscription
    from before_session b
    union all
    select d.user_id, 'daily:' || to_char(d.due_at, 'YYYY-MM-DD'), 'daily', null, '/pray', d.push_subscription
    from daily d
    where d.local_now < d.due_at + interval '5 minutes'
  ),
  claimed as (
    insert into public.sent_reminders (user_id, key)
    select d.user_id, d.key
    from due d
    where not exists (
      select 1 from public.sent_reminders s where s.user_id = d.user_id and s.key = d.key
    )
    limit p_limit
    on conflict do nothing
    returning sent_reminders.user_id, sent_reminders.key
  )
  select d.user_id, d.key, d.kind, d.title, d.url, d.push_subscription
  from claimed c
  join due d on d.user_id = c.user_id and d.key = c.key;
$$;

revoke all on function public.claim_due_reminders(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz, integer) to service_role;
