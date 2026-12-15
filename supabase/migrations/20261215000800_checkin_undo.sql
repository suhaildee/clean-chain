-- Undo (brief, section 5b): members may delete their own answer for today or
-- yesterday. Deleting only turns a day back into "not answered", so it can't
-- be used to cheat; re-answering still goes through validate_checkin.
create policy "undo own" on public.checkins for delete to authenticated
  using (
    user_id = (select auth.uid())
    and date >= (now() at time zone coalesce((select p.timezone from public.profiles p where p.id = (select auth.uid())), 'UTC'))::date - 1
  );
