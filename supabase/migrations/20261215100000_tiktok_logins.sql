-- Which Createarn account each TikTok account logs in to. Only the server (with the service role key,
-- after TikTok has confirmed the log-in) writes here, so a creator can't claim someone else's TikTok.
create table public.tiktok_links (
  open_id text primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  linked_at timestamptz not null default now()
);
alter table public.tiktok_links enable row level security;
-- No policies: browsers can't read or write it. A creator sees their own TikTok on their creator row.
