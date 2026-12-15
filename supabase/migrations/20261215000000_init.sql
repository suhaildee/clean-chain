-- Clean Chain: initial schema (brief, sections 4 and 5a).
-- Row Level Security on every table. A user can only read challenges they
-- belong to, and check-ins from those challenges.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 30),
  avatar_emoji text not null default '🙂' check (char_length(avatar_emoji) <= 8),
  timezone text not null default 'UTC',
  show_slips_to_group boolean not null default false,
  allow_name_on_friend_cards boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  habit_type text not null check (habit_type in ('sugar', 'alcohol', 'junk', 'social', 'vaping', 'custom')),
  custom_label text check (char_length(custom_label) <= 40),
  length_days int check (length_days between 2 and 365), -- null = open-ended
  start_date date not null,
  daily_cost numeric(10, 2) check (daily_cost is null or daily_cost >= 0),
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  check (habit_type <> 'custom' or custom_label is not null)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  -- The member's local date when they joined; their chain counts from here.
  joined_on date not null,
  reminder_time time not null default '21:00',
  primary key (challenge_id, user_id)
);
create index on public.challenge_members (user_id);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null,
  user_id uuid not null,
  date date not null, -- the user's local date
  status text not null check (status in ('clean', 'slipped')),
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, date),
  foreign key (challenge_id, user_id) references public.challenge_members (challenge_id, user_id) on delete cascade
);

-- Chain freezes (Pro). One per 30 days, checked in use_freeze().
create table public.freezes (
  challenge_id uuid not null,
  user_id uuid not null,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id, date),
  foreign key (challenge_id, user_id) references public.challenge_members (challenge_id, user_id) on delete cascade
);

create table public.push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade, -- null = group milestone
  kind text not null check (kind in ('chain', 'complete', 'money', 'group_chain', 'group_complete')),
  value int not null,
  reached_on date not null,
  created_at timestamptz not null default now()
);
create unique index milestones_once on public.milestones (challenge_id, coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, value);

create table public.cheers (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id uuid not null references public.profiles (id) on delete cascade,
  milestone uuid references public.milestones (id) on delete cascade,
  kind text not null check (kind in ('proud', 'keep_going', 'inspiring')), -- presets only, no free text
  created_at timestamptz not null default now(),
  check (from_user_id <> to_user_id)
);
create index on public.cheers (to_user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies don't recurse)
-- ---------------------------------------------------------------------------

create or replace function public.is_member(p_challenge uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.challenge_members
    where challenge_id = p_challenge and user_id = (select auth.uid())
  );
$$;

create or replace function public.shares_challenge(p_user uuid)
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

-- The user's local date and hour, from their profile timezone.
create or replace function public.local_now(p_user uuid)
returns timestamp
language sql stable security definer set search_path = ''
as $$
  select now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'UTC');
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.checkins enable row level security;
alter table public.freezes enable row level security;
alter table public.push_tokens enable row level security;
alter table public.milestones enable row level security;
alter table public.cheers enable row level security;

-- profiles: your own, plus people you share a challenge with.
create policy "read own and fellow members" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_challenge(id));
create policy "insert own" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- challenges: members can read; owners create, edit and delete.
create policy "members read" on public.challenges for select to authenticated
  using (public.is_member(id) or owner_id = (select auth.uid()));
create policy "owner creates" on public.challenges for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "owner updates" on public.challenges for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner deletes" on public.challenges for delete to authenticated
  using (owner_id = (select auth.uid()));

-- challenge_members: members see each other. Owners add themselves on create;
-- everyone else joins through join_challenge(). You can leave or change your own reminder.
create policy "members read members" on public.challenge_members for select to authenticated
  using (public.is_member(challenge_id));
create policy "owner adds self" on public.challenge_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.challenges c where c.id = challenge_id and c.owner_id = (select auth.uid()))
  );
create policy "update own membership" on public.challenge_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "leave" on public.challenge_members for delete to authenticated
  using (user_id = (select auth.uid()));

-- checkins: you read and write only your own rows. The group reads them
-- through group_checkins(), which hides the word "slipped" (brief, section 4).
create policy "read own" on public.checkins for select to authenticated
  using (user_id = (select auth.uid()));
create policy "write own" on public.checkins for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));
create policy "change own" on public.checkins for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- freezes: members read (a frozen day keeps the group chain going); writes via use_freeze().
create policy "members read freezes" on public.freezes for select to authenticated
  using (public.is_member(challenge_id));

-- push_tokens: your own only.
create policy "own tokens" on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- milestones: members read; you record your own (group ones via the server later).
create policy "members read milestones" on public.milestones for select to authenticated
  using (public.is_member(challenge_id));
create policy "record own milestone" on public.milestones for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));

-- cheers: sender and receiver read; send only to fellow members.
create policy "read own cheers" on public.cheers for select to authenticated
  using (from_user_id = (select auth.uid()) or to_user_id = (select auth.uid()));
create policy "send cheer" on public.cheers for insert to authenticated
  with check (
    from_user_id = (select auth.uid())
    and public.is_member(challenge_id)
    and exists (select 1 from public.challenge_members m where m.challenge_id = cheers.challenge_id and m.user_id = to_user_id)
  );

-- ---------------------------------------------------------------------------
-- Check-in date rules, enforced on the server too
-- ---------------------------------------------------------------------------

create or replace function public.validate_checkin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  local_ts timestamp := public.local_now(new.user_id);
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

create trigger checkins_validate before insert or update on public.checkins
  for each row execute function public.validate_checkin();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Everyone's check-ins in a challenge, with slips shown as 'reset' unless the
-- member chose to show them. Your own rows always show the real status.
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
  where c.challenge_id = p_challenge and public.is_member(p_challenge);
$$;

-- What someone sees before joining from an invite link.
create or replace function public.preview_invite(p_code text)
returns table (challenge_id uuid, habit_type text, custom_label text, length_days int, start_date date, owner_name text, member_count int)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.habit_type, c.custom_label, c.length_days, c.start_date, p.display_name,
    (select count(*)::int from public.challenge_members m where m.challenge_id = c.id)
  from public.challenges c
  join public.profiles p on p.id = c.owner_id
  where c.invite_code = upper(p_code);
$$;

-- Join a challenge by invite code. The group size cap here is the Pro maximum;
-- the Free limit of 3 is checked in the app until RevenueCat's webhook can set
-- the owner's plan on the server (week 3).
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
    values (ch.id, uid, greatest(public.local_now(uid)::date, ch.start_date), p_reminder);
  return ch.id;
end;
$$;

-- Protect a missed day. One freeze per 30 days per challenge. Pro is checked
-- in the app until the RevenueCat webhook lands.
create or replace function public.use_freeze(p_challenge uuid, p_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if not public.is_member(p_challenge) then raise exception 'Not a member'; end if;
  if exists (select 1 from public.checkins where challenge_id = p_challenge and user_id = uid and date = p_date) then
    raise exception 'That day was checked in';
  end if;
  if p_date >= public.local_now(uid)::date then raise exception 'Only past days can be frozen'; end if;
  if exists (
    select 1 from public.freezes
    where challenge_id = p_challenge and user_id = uid and abs(date - p_date) < 30
  ) then
    raise exception 'One freeze every 30 days';
  end if;
  insert into public.freezes (challenge_id, user_id, date) values (p_challenge, uid, p_date);
end;
$$;

-- Account deletion removes every row of the user's data (brief, section 8).
-- Deleting the auth user cascades through profiles to everything else; challenges
-- they own go too, which removes them for the other members.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from auth.users where id = (select auth.uid());
end;
$$;

-- New invite codes: 8 characters, no look-alikes (0/O, 1/I).
create or replace function public.new_invite_code()
returns text
language sql volatile set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1), '')
  from generate_series(1, 8);
$$;
alter table public.challenges alter column invite_code set default public.new_invite_code();

-- Create a profile row when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only signed-in users may call the RPCs.
revoke execute on function public.group_checkins(uuid), public.preview_invite(text), public.join_challenge(text, time),
  public.use_freeze(uuid, date), public.delete_my_account(), public.is_member(uuid), public.shares_challenge(uuid),
  public.local_now(uuid)
  from public, anon;
grant execute on function public.group_checkins(uuid), public.preview_invite(text), public.join_challenge(text, time),
  public.use_freeze(uuid, date), public.delete_my_account(), public.is_member(uuid), public.shares_challenge(uuid),
  public.local_now(uuid)
  to authenticated;
