-- Streak freezes (brief, section 4, Dee Dec 16 2026): Pro only. One is earned
-- for every 7 clean days in a challenge, at most 3 held at once, and one covers
-- a missed past day. The Pro check follows enforce_pro_limits like the others.
create or replace function public.use_freeze(p_challenge uuid, p_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  enforce boolean := coalesce((select value from private.app_config where key = 'enforce_pro_limits'), 'false') = 'true';
  clean_days int;
  used int;
begin
  if not private.is_member(p_challenge) then raise exception 'Not a member'; end if;
  if enforce and not private.has_pro(uid) then raise exception 'Streak freezes are part of Pro'; end if;
  if exists (select 1 from public.checkins where challenge_id = p_challenge and user_id = uid and date = p_date) then
    raise exception 'That day was checked in';
  end if;
  if p_date >= private.local_now(uid)::date then raise exception 'Only past days can be frozen'; end if;
  select count(*) into clean_days from public.checkins where challenge_id = p_challenge and user_id = uid and status = 'clean';
  select count(*) into used from public.freezes where challenge_id = p_challenge and user_id = uid;
  if least(3, clean_days / 7 - used) < 1 then raise exception 'No streak freeze ready yet'; end if;
  insert into public.freezes (challenge_id, user_id, date) values (p_challenge, uid, p_date);
end;
$$;
