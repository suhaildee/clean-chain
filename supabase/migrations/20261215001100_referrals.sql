-- Referrals (brief, section 5b, Dee's rules):
-- * A friend counts when they join through your invite on a new account and
--   then stay clean 7 days in a row in that challenge.
-- * Every 3 such friends earn the inviter 1 free month of Pro, at most 3 a
--   year, and never while they already have Pro.
-- * The invited friend sees the `referred` offering (14-day trial) in the app.
-- The month itself is granted by the claim-referral edge function through a
-- RevenueCat promotional entitlement.

create table public.referrals (
  invitee_id uuid primary key references public.profiles (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id uuid references public.challenges (id) on delete set null,
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  reward_id uuid,
  check (invitee_id <> inviter_id)
);
create index referrals_inviter_idx on public.referrals (inviter_id);
alter table public.referrals enable row level security;
-- No policies: read through my_referrals(), written only by triggers.

create table public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'granted', 'skipped')),
  granted_at timestamptz
);
create index referral_rewards_inviter_idx on public.referral_rewards (inviter_id);
alter table public.referral_rewards enable row level security;

-- A new account joining someone's group is a referral by the group's creator.
create or replace function private.record_referral()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare owner uuid; created timestamptz;
begin
  select owner_id into owner from public.challenges where id = new.challenge_id;
  if owner is null or owner = new.user_id then return new; end if;
  select u.created_at into created from auth.users u where u.id = new.user_id;
  if created is null or created < now() - interval '1 day' then return new; end if;
  if exists (select 1 from public.challenge_members m where m.user_id = new.user_id and m.challenge_id <> new.challenge_id) then
    return new;
  end if;
  insert into public.referrals (invitee_id, inviter_id, challenge_id) values (new.user_id, owner, new.challenge_id)
  on conflict (invitee_id) do nothing;
  return new;
end;
$$;
create trigger challenge_members_referral after insert on public.challenge_members
  for each row execute function private.record_referral();

-- After each clean check-in: has the friend now stayed clean 7 days in a row?
-- If so, and the inviter has 3 qualified friends, create a reward.
create or replace function private.check_referral()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare r public.referrals; clean_days int; ready int; this_year int; reward uuid;
begin
  if new.status <> 'clean' then return new; end if;
  select * into r from public.referrals where invitee_id = new.user_id and qualified_at is null and challenge_id = new.challenge_id;
  if r.invitee_id is null then return new; end if;

  select count(distinct c.date) into clean_days from public.checkins c
  where c.user_id = new.user_id and c.challenge_id = new.challenge_id and c.status = 'clean'
    and c.date between new.date - 6 and new.date;
  if clean_days < 7 then return new; end if;
  update public.referrals set qualified_at = now() where invitee_id = r.invitee_id;

  select count(*) into ready from public.referrals where inviter_id = r.inviter_id and qualified_at is not null and reward_id is null;
  if ready < 3 then return new; end if;
  select count(*) into this_year from public.referral_rewards
  where inviter_id = r.inviter_id and status <> 'skipped' and created_at > now() - interval '1 year';
  if this_year >= 3 or private.has_pro(r.inviter_id) then return new; end if;

  insert into public.referral_rewards (inviter_id) values (r.inviter_id) returning id into reward;
  update public.referrals set reward_id = reward
  where invitee_id in (
    select invitee_id from public.referrals
    where inviter_id = r.inviter_id and qualified_at is not null and reward_id is null
    order by qualified_at limit 3
  );
  return new;
end;
$$;
create trigger checkins_referral after insert or update of status on public.checkins
  for each row execute function private.check_referral();

revoke execute on function private.record_referral(), private.check_referral() from public, anon, authenticated;

-- What the app shows: your progress as an inviter, and whether you were invited.
create or replace function public.my_referrals()
returns table (friends_joined int, friends_qualified int, toward_next int, months_this_year int, pending_rewards int, was_referred boolean)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::int from public.referrals where inviter_id = (select auth.uid())),
    (select count(*)::int from public.referrals where inviter_id = (select auth.uid()) and qualified_at is not null),
    (select count(*)::int from public.referrals where inviter_id = (select auth.uid()) and qualified_at is not null and reward_id is null),
    (select count(*)::int from public.referral_rewards where inviter_id = (select auth.uid()) and status = 'granted' and created_at > now() - interval '1 year'),
    (select count(*)::int from public.referral_rewards where inviter_id = (select auth.uid()) and status = 'pending'),
    exists (select 1 from public.referrals where invitee_id = (select auth.uid()) and created_at > now() - interval '30 days');
$$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;
