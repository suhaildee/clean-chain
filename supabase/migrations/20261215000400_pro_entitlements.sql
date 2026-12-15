-- Pro on the server (brief, section 6). RevenueCat's webhook (edge function
-- revenuecat-webhook) writes here; the app never can. Free groups hold 3
-- people, Pro groups 20, based on the challenge owner's Pro.

create table private.entitlements (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  lifetime boolean not null default false,
  pro_until timestamptz,
  updated_at timestamptz not null default now()
);

-- Server switches. enforce_pro_limits stays off until RevenueCat is live, so
-- testing with the app's "Pretend I have Pro" switch still works.
create table private.app_config (
  key text primary key,
  value text not null
);
insert into private.app_config (key, value) values ('enforce_pro_limits', 'false');

create or replace function private.has_pro(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.entitlements e
    where e.user_id = p_user and (e.lifetime or e.pro_until > now())
  );
$$;
revoke execute on function private.has_pro(uuid) from public, anon, authenticated;

create or replace function public.join_challenge(p_code text, p_reminder time default '21:00')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ch public.challenges;
  members int;
  max_members int := 20;
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into ch from public.challenges where invite_code = upper(p_code);
  if ch.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from public.challenge_members where challenge_id = ch.id and user_id = uid) then
    return ch.id;
  end if;
  if coalesce((select value from private.app_config where key = 'enforce_pro_limits'), 'false') = 'true'
     and not private.has_pro(ch.owner_id) then
    max_members := 3;
  end if;
  select count(*) into members from public.challenge_members where challenge_id = ch.id;
  if members >= max_members then raise exception 'This group is full'; end if;
  insert into public.challenge_members (challenge_id, user_id, joined_on, reminder_time)
    values (ch.id, uid, greatest(private.local_now(uid)::date, ch.start_date), p_reminder);
  return ch.id;
end;
$$;

revoke all on private.entitlements, private.app_config from public, anon, authenticated;
alter table private.entitlements enable row level security;
alter table private.app_config enable row level security;
