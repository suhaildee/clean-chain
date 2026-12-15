-- Move a solo challenge from the phone into the user's account (brief, week 2).
-- Old check-ins are inserted as-is, so the late check-in rule is skipped for
-- this one transaction only.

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
  if current_setting('cleanchain.importing', true) = 'on' then
    return new;
  end if;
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
revoke execute on function public.validate_checkin() from public, anon, authenticated;

-- p: { habit_type, custom_label, length_days, start_date, daily_cost, reminder_time,
--      checkins: [{date, status}], freezes: [date] }
create or replace function public.import_solo_challenge(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date;
  start date := (p ->> 'start_date')::date;
  ch_id uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  today := private.local_now(uid)::date;
  if start > today or start < today - 730 then raise exception 'Start date out of range'; end if;

  insert into public.challenges (owner_id, habit_type, custom_label, length_days, start_date, daily_cost)
  values (uid, p ->> 'habit_type', p ->> 'custom_label', (p ->> 'length_days')::int, start, (p ->> 'daily_cost')::numeric)
  returning id into ch_id;

  insert into public.challenge_members (challenge_id, user_id, joined_on, reminder_time)
  values (ch_id, uid, start, coalesce((p ->> 'reminder_time')::time, '21:00'));

  perform set_config('cleanchain.importing', 'on', true);
  insert into public.checkins (challenge_id, user_id, date, status)
  select ch_id, uid, (x ->> 'date')::date, x ->> 'status'
  from jsonb_array_elements(coalesce(p -> 'checkins', '[]'::jsonb)) x
  where (x ->> 'date')::date between start and today;
  perform set_config('cleanchain.importing', 'off', true);

  insert into public.freezes (challenge_id, user_id, date)
  select ch_id, uid, (x #>> '{}')::date
  from jsonb_array_elements(coalesce(p -> 'freezes', '[]'::jsonb)) x
  where (x #>> '{}')::date between start and today;

  return ch_id;
end;
$$;
revoke execute on function public.import_solo_challenge(jsonb) from public, anon;
grant execute on function public.import_solo_challenge(jsonb) to authenticated;

-- Signed-in users need it for the invite_code column default; nobody else does.
revoke execute on function public.new_invite_code() from public, anon;
grant execute on function public.new_invite_code() to authenticated;
