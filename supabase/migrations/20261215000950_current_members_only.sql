-- After leaving or removal, people stop sharing a group: profile visibility and
-- invite previews count current members only.
create or replace function private.shares_challenge(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.challenge_members a
    join public.challenge_members b on a.challenge_id = b.challenge_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
      and a.left_on is null and b.left_on is null
  );
$$;

create or replace function public.preview_invite(p_code text)
returns table (challenge_id uuid, habit_type text, custom_label text, length_days int, start_date date, owner_name text, member_count int)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.habit_type, c.custom_label, c.length_days, c.start_date, p.display_name,
    (select count(*)::int from public.challenge_members m where m.challenge_id = c.id and m.left_on is null)
  from public.challenges c
  join public.profiles p on p.id = c.owner_id
  where c.invite_code = upper(p_code);
$$;
