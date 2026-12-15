-- Week 3: group milestones and cheers (brief, section 5a).

-- Members can record their own milestones (chain, complete, money) and the
-- group's (user_id null). The unique index keeps each one to a single row.
drop policy "record own milestone" on public.milestones;
create policy "record milestone" on public.milestones for insert to authenticated
  with check (
    private.is_member(challenge_id)
    and (
      (user_id = (select auth.uid()) and kind in ('chain', 'complete', 'money'))
      or (user_id is null and kind in ('group_chain', 'group_complete'))
    )
  );

-- At most one cheer a day from one person to another for the same milestone
-- (or for no milestone), so cheers can't be used to spam pushes.
create unique index cheers_once_a_day on public.cheers (
  challenge_id, from_user_id, to_user_id,
  coalesce(milestone, '00000000-0000-0000-0000-000000000000'::uuid),
  ((created_at at time zone 'UTC')::date)
);

-- The milestone a cheer points at must be in the same challenge and belong to
-- the person cheered (or to the whole group).
create or replace function private.check_cheer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.milestone is not null and not exists (
    select 1 from public.milestones m
    where m.id = new.milestone and m.challenge_id = new.challenge_id
      and (m.user_id is null or m.user_id = new.to_user_id)
  ) then
    raise exception 'Milestone does not match this cheer';
  end if;
  return new;
end $$;
revoke execute on function private.check_cheer() from public, anon, authenticated;
create trigger cheers_check before insert on public.cheers for each row execute function private.check_cheer();
