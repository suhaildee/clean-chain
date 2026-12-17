-- Smoking and vaping become separate habits (Dee, Dec 17 2026). 'vaping' stays
-- valid: it is the old combined "vaping or smoking" habit of existing challenges.
alter table public.challenges drop constraint challenges_habit_type_check;
alter table public.challenges add constraint challenges_habit_type_check
  check (habit_type in ('sugar', 'alcohol', 'junk', 'social', 'smoking', 'vape', 'vaping', 'custom'));
