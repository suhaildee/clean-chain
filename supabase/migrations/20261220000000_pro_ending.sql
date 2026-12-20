-- When Pro ends (brief, section 6, Dee Dec 20 2026).
--
-- Groups past the free one go on hold for that member: no check-ins, and the
-- days neither count nor break their chain or the group's. `holds` is a list of
-- {"from": date, "to": date | null}; the open one (to = null) is the hold now.
alter table public.challenge_members add column holds jsonb not null default '[]'::jsonb;

create or replace function public.set_on_hold(p_challenge uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date;
  h jsonb;
  open_idx int;
begin
  if not private.is_member(p_challenge) then raise exception 'Not a member'; end if;
  today := private.local_now(uid)::date;
  select holds into h from public.challenge_members where challenge_id = p_challenge and user_id = uid;
  select (t.i - 1)::int into open_idx
    from jsonb_array_elements(h) with ordinality as t(e, i)
    where t.e ->> 'to' is null
    limit 1;
  if p_on then
    if open_idx is null then
      -- Today's answer, if given, still counts: the hold starts tomorrow then.
      h := h || jsonb_build_array(jsonb_build_object(
        'from', case when exists (
          select 1 from public.checkins where challenge_id = p_challenge and user_id = uid and date = today
        ) then today + 1 else today end,
        'to', null));
    end if;
  elsif open_idx is not null then
    if (h -> open_idx ->> 'from')::date >= today then
      h := h - open_idx;
    else
      h := jsonb_set(h, array[open_idx::text, 'to'], to_jsonb(today - 1));
    end if;
  end if;
  update public.challenge_members set holds = h where challenge_id = p_challenge and user_id = uid;
end;
$$;
revoke execute on function public.set_on_hold(uuid, boolean) from public, anon;
grant execute on function public.set_on_hold(uuid, boolean) to authenticated;

-- Streak freezes earned while Pro stay usable after it ends: only clean days
-- before Pro ended earn them then (never Pro: none).
create or replace function public.use_freeze(p_challenge uuid, p_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  enforce boolean := coalesce((select value from private.app_config where key = 'enforce_pro_limits'), 'false') = 'true';
  ended date;
  clean_days int;
  used int;
begin
  if not private.is_member(p_challenge) then raise exception 'Not a member'; end if;
  if exists (select 1 from public.checkins where challenge_id = p_challenge and user_id = uid and date = p_date) then
    raise exception 'That day was checked in';
  end if;
  if p_date >= private.local_now(uid)::date then raise exception 'Only past days can be frozen'; end if;
  if enforce and not private.has_pro(uid) then
    select e.pro_until::date into ended from private.entitlements e where e.user_id = uid;
    if ended is null then raise exception 'Streak freezes are part of Pro'; end if;
  end if;
  select count(*) into clean_days from public.checkins
    where challenge_id = p_challenge and user_id = uid and status = 'clean' and (ended is null or date < ended);
  select count(*) into used from public.freezes where challenge_id = p_challenge and user_id = uid;
  if least(3, clean_days / 7 - used) < 1 then raise exception 'No streak freeze ready yet'; end if;
  insert into public.freezes (challenge_id, user_id, date) values (p_challenge, uid, p_date);
end;
$$;
