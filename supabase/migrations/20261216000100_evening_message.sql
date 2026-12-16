-- Evening reminder (brief, section 5b, Dee Dec 16 2026): the group's creator can
-- set the words of its evening reminder. The existing "owner updates" policy covers it.
alter table public.challenges add column evening_message text check (char_length(evening_message) <= 80);
