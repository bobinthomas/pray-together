-- Security fixes and helpers

-- 1. Only leaders can update sessions. Members no longer update sessions directly.
drop policy if exists "Leaders can update sessions" on public.sessions;
create policy "Leaders can update sessions"
  on public.sessions for update to authenticated
  using (public.is_group_leader(group_id))
  with check (public.is_group_leader(group_id));

-- 2. Keep participant_count in sync from session_participants.
create or replace function public.sync_session_participant_count()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.sessions set participant_count = participant_count + 1 where id = new.session_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.sessions set participant_count = greatest(participant_count - 1, 0) where id = old.session_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists on_session_participant_change on public.session_participants;
create trigger on_session_participant_change
  after insert or delete on public.session_participants
  for each row execute function public.sync_session_participant_count();

-- 3. Intentions: only the author or a group leader can update rows.
drop policy if exists "Authors and leaders can update intentions" on public.intentions;
create policy "Authors and leaders can update intentions"
  on public.intentions for update to authenticated
  using (auth.uid() = author_id or public.is_group_leader(group_id))
  with check (auth.uid() = author_id or public.is_group_leader(group_id));

-- 4. Members count a prayer and report intentions through safe functions.
create or replace function public.pray_for_intention(intention_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.intentions i
  set prayed_count = i.prayed_count + 1
  where i.id = intention_id
    and i.is_hidden = false
    and public.is_group_member(i.group_id);
  if not found then
    raise exception 'Intention not available';
  end if;
end;
$$;

create or replace function public.report_intention(intention_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.intentions i
  set is_reported = true
  where i.id = intention_id
    and public.is_group_member(i.group_id);
  if not found then
    raise exception 'Intention not available';
  end if;
end;
$$;

revoke all on function public.pray_for_intention(uuid) from public;
revoke all on function public.report_intention(uuid) from public;
grant execute on function public.pray_for_intention(uuid) to authenticated;
grant execute on function public.report_intention(uuid) to authenticated;
