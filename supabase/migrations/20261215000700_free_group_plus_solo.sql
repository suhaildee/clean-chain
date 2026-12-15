-- Free: one solo challenge plus one group. On the server only groups count: a
-- challenge that is someone else's, or has friends in it. A solo challenge
-- moved into the account (yours, just you) doesn't. Same as 000600 otherwise.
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
  if exists (select 1 from public.challenge_members where challenge_id = ch.id and user_id = uid) then
    return ch.id;
  end if;
  if enforce and not private.has_pro(ch.owner_id) then
    max_members := 3;
  end if;
  if enforce and not private.has_pro(uid) and exists (
    select 1 from public.challenge_members m join public.challenges c on c.id = m.challenge_id
    where m.user_id = uid
      and (c.length_days is null or c.start_date + c.length_days > private.local_now(uid)::date)
      and (c.owner_id <> uid or (select count(*) from public.challenge_members x where x.challenge_id = c.id) > 1)
  ) then
    raise exception 'Free accounts can be in one group at a time';
  end if;
  select count(*) into members from public.challenge_members where challenge_id = ch.id;
  if members >= max_members then raise exception 'This group is full'; end if;
  insert into public.challenge_members (challenge_id, user_id, joined_on, reminder_time)
    values (ch.id, uid, greatest(private.local_now(uid)::date, ch.start_date), p_reminder);
  return ch.id;
end;
$$;
