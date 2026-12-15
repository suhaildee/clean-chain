-- Move policy helpers out of the exposed API schema, and stop trigger
-- functions from being callable over the API (Supabase security advisor).

create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.is_member(uuid) set schema private;
alter function public.shares_challenge(uuid) set schema private;
alter function public.local_now(uuid) set schema private;

-- Function bodies refer to helpers by name, so point them at the new schema.
create or replace function private.shares_challenge(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.challenge_members a
    join public.challenge_members b on a.challenge_id = b.challenge_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

create or replace function public.validate_checkin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  local_ts timestamp := private.local_now(new.user_id);
  today date := local_ts::date;
  joined date;
  ch public.challenges;
begin
  select joined_on into joined from public.challenge_members
    where challenge_id = new.challenge_id and user_id = new.user_id;
  select * into ch from public.challenges where id = new.challenge_id;

  if new.date > today then
    raise exception 'Check-ins cannot be in the future';
  end if;
  if new.date < today - 1 or (new.date = today - 1 and extract(hour from local_ts) >= 12) then
    raise exception 'That day can no longer be checked in';
  end if;
  if new.date < greatest(joined, ch.start_date) then
    raise exception 'That day is before you joined';
  end if;
  if ch.length_days is not null and new.date > ch.start_date + (ch.length_days - 1) then
    raise exception 'The challenge has ended';
  end if;
  return new;
end;
$$;

create or replace function public.group_checkins(p_challenge uuid)
returns table (user_id uuid, date date, status text)
language sql stable security definer set search_path = ''
as $$
  select c.user_id, c.date,
    case
      when c.status = 'slipped' and c.user_id <> (select auth.uid()) and not p.show_slips_to_group then 'reset'
      else c.status
    end
  from public.checkins c
  join public.profiles p on p.id = c.user_id
  where c.challenge_id = p_challenge and private.is_member(p_challenge);
$$;

create or replace function public.join_challenge(p_code text, p_reminder time default '21:00')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ch public.challenges;
  members int;
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into ch from public.challenges where invite_code = upper(p_code);
  if ch.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from public.challenge_members where challenge_id = ch.id and user_id = uid) then
    return ch.id;
  end if;
  select count(*) into members from public.challenge_members where challenge_id = ch.id;
  if members >= 20 then raise exception 'This group is full'; end if;
  insert into public.challenge_members (challenge_id, user_id, joined_on, reminder_time)
    values (ch.id, uid, greatest(private.local_now(uid)::date, ch.start_date), p_reminder);
  return ch.id;
end;
$$;

create or replace function public.use_freeze(p_challenge uuid, p_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if not private.is_member(p_challenge) then raise exception 'Not a member'; end if;
  if exists (select 1 from public.checkins where challenge_id = p_challenge and user_id = uid and date = p_date) then
    raise exception 'That day was checked in';
  end if;
  if p_date >= private.local_now(uid)::date then raise exception 'Only past days can be frozen'; end if;
  if exists (
    select 1 from public.freezes
    where challenge_id = p_challenge and user_id = uid and abs(date - p_date) < 30
  ) then
    raise exception 'One freeze every 30 days';
  end if;
  insert into public.freezes (challenge_id, user_id, date) values (p_challenge, uid, p_date);
end;
$$;

-- local_now is only for the server's own functions.
revoke execute on function private.local_now(uuid) from public, anon, authenticated;

-- Trigger functions are never called directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.validate_checkin() from public, anon, authenticated;
