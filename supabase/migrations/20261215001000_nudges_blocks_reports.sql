-- Nudges, blocking and reporting (brief, section 5b).

-- Blocks: you stop getting cheers and nudges from someone.
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
create policy "see own blocks" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "block" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "unblock" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
create index blocks_blocked_idx on public.blocks (blocked_id);

create or replace function private.blocked_between(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke execute on function private.blocked_between(uuid, uuid) from public, anon;
grant execute on function private.blocked_between(uuid, uuid) to authenticated;

-- Reports go to us; the reporter can't read them back.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid references public.profiles (id) on delete set null,
  challenge_id uuid references public.challenges (id) on delete set null,
  reason text not null check (reason in ('name_or_emoji', 'harassment', 'spam', 'other')),
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "report" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and reported_id <> reporter_id);

-- Nudges: one a day from you to each friend, only while you share a group.
create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  unique (from_user_id, to_user_id, day),
  check (from_user_id <> to_user_id)
);
alter table public.nudges enable row level security;
create index nudges_to_idx on public.nudges (to_user_id);
create index nudges_challenge_idx on public.nudges (challenge_id);
create policy "see own nudges" on public.nudges for select to authenticated
  using (from_user_id = (select auth.uid()) or to_user_id = (select auth.uid()));
create policy "send nudge" on public.nudges for insert to authenticated
  with check (
    from_user_id = (select auth.uid())
    and day = (now() at time zone 'utc')::date
    and private.is_member(challenge_id)
    and exists (select 1 from public.challenge_members m where m.challenge_id = nudges.challenge_id and m.user_id = to_user_id and m.left_on is null)
    and not private.blocked_between(from_user_id, to_user_id)
  );

-- Cheers also stop between blocked people.
alter policy "send cheer" on public.cheers
  with check (
    from_user_id = (select auth.uid())
    and private.is_member(challenge_id)
    and exists (select 1 from public.challenge_members m where m.challenge_id = cheers.challenge_id and m.user_id = to_user_id and m.left_on is null)
    and not private.blocked_between(from_user_id, to_user_id)
  );
