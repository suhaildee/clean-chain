-- In-app feedback (brief, section 5b, Dee Dec 17 2026). Written only by the
-- send-feedback edge function, which also emails it once FEEDBACK_EMAIL is set.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  install_id text check (char_length(install_id) <= 64),
  kind text not null check (kind in ('bug', 'idea', 'other', 'unhappy')),
  message text not null check (char_length(message) between 1 and 2000),
  app_version text check (char_length(app_version) <= 40),
  platform text check (char_length(platform) <= 20),
  os_version text check (char_length(os_version) <= 40),
  device text check (char_length(device) <= 80),
  screenshot_path text,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
-- No policies: nobody reads or writes it from the app directly.
create index feedback_created_idx on public.feedback (created_at desc);

-- Screenshots: a private bucket only the edge function writes to.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 3145728, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;
