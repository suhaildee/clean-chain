-- Groups (brief, section 5b): leaving keeps your past days, the creator can
-- remove members, and ownership passes to the longest-standing member.

alter table public.challenge_members add column left_on date;

-- Only current members count as members.
create or replace function private.is_member(p_challenge uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.challenge_members
    where challenge_id = p_challenge and user_id = (select auth.uid()) and left_on is null
  );
$$;

-- Members can change only their reminder; leaving and removing go through RPCs.
drop policy "leave" on public.challenge_members;
drop policy "update own membership" on public.challenge_members;
create policy "update own reminder" on public.challenge_members for update to authenticated
  using (user_id = (select auth.uid()) and left_on is null) with check (user_id = (select auth.uid()));
revoke update on public.challenge_members from authenticated;
grant update (reminder_time) on public.challenge_members to authenticated;

-- Cheers only to current members.
drop policy "send cheer" on public.cheers;
create policy "send cheer" on public.cheers for insert to authenticated
  with check (
    from_user_id = (select auth.uid())
    and private.is_member(challenge_id)
    and exists (select 1 from public.challenge_members m where m.challenge_id = cheers.challenge_id and m.user_id = to_user_id and m.left_on is null)
  );

-- Hand a group to its longest-standing current member, or delete it if empty.
create or replace function private.pass_on(p_challenge uuid, p_from uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare heir uuid;
begin
  select user_id into heir from public.challenge_members
  where challenge_id = p_challenge and user_id <> p_from and left_on is null
  order by joined_at limit 1;
  if heir is null then
    delete from public.challenges where id = p_challenge;
  else
    update public.challenges set owner_id = heir where id = p_challenge and owner_id = p_from;
  end if;
end;
$$;
revoke execute on function private.pass_on(uuid, uuid) from public, anon, authenticated;

create or replace function public.leave_challenge(p_challenge uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if not private.is_member(p_challenge) then raise exception 'Not a member'; end if;
  update public.challenge_members set left_on = private.local_now(uid)::date
  where challenge_id = p_challenge and user_id = uid;
  if exists (select 1 from public.challenges where id = p_challenge and owner_id = uid) then
    perform private.pass_on(p_challenge, uid);
  elsif not exists (select 1 from public.challenge_members where challenge_id = p_challenge and left_on is null) then
    delete from public.challenges where id = p_challenge;
  end if;
end;
$$;

create or replace function public.remove_member(p_challenge uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if not exists (select 1 from public.challenges where id = p_challenge and owner_id = uid) then
    raise exception 'Only the group creator can remove people';
  end if;
  if p_user = uid then raise exception 'Use leave instead'; end if;
  update public.challenge_members set left_on = private.local_now(p_user)::date
  where challenge_id = p_challenge and user_id = p_user and left_on is null;
end;
$$;

revoke execute on function public.leave_challenge(uuid), public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.leave_challenge(uuid), public.remove_member(uuid, uuid) to authenticated;

-- Deleting an account passes your groups on instead of deleting them.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid()); ch uuid;
begin
  for ch in select id from public.challenges where owner_id = uid loop
    perform private.pass_on(ch, uid);
  end loop;
  delete from auth.users where id = uid;
end;
$$;

-- Joining again after leaving starts a fresh membership. Same rules as before
-- otherwise; left members don't count toward size or the free limit.
create or replace function public.join_challenge(p_code text, p_reminder time default '21:00')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ch public.challenges;
  members int;
  max_members int := 20;
  enforce boolean := coalesce((select value from private.app_config where key = 'enforce_pro_limits'), 'false') = 'true';
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into ch from public.challenges where invite_code = upper(p_code);
  if ch.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from public.challenge_members where challenge_id = ch.id and user_id = uid and left_on is null) then
    return ch.id;
  end if;
  if enforce and not private.has_pro(ch.owner_id) then
    max_members := 3;
  end if;
  if enforce and not private.has_pro(uid) and exists (
    select 1 from public.challenge_members m join public.challenges c on c.id = m.challenge_id
    where m.user_id = uid and m.left_on is null
      and (c.length_days is null or c.start_date + c.length_days > private.local_now(uid)::date)
      and (c.owner_id <> uid or (select count(*) from public.challenge_members x where x.challenge_id = c.id and x.left_on is null) > 1)
  ) then
    raise exception 'Free accounts can be in one group at a time';
  end if;
  select count(*) into members from public.challenge_members where challenge_id = ch.id and left_on is null;
  if members >= max_members then raise exception 'This group is full'; end if;
  insert into public.challenge_members (challenge_id, user_id, joined_on, reminder_time)
    values (ch.id, uid, greatest(private.local_now(uid)::date, ch.start_date), p_reminder)
  on conflict (challenge_id, user_id) do update
    set left_on = null, joined_on = excluded.joined_on, joined_at = now(), reminder_time = excluded.reminder_time;
  return ch.id;
end;
$$;
