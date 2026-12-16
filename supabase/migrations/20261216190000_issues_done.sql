-- The admin's day-by-day pages list what came up each day. Most of it is finished by a decision (a
-- video approved, a campaign ended). The rest is marked as done by hand, and kept here.
create table public.issues_done (
  id text primary key default private.new_id('i'),
  issue text not null,   -- which issue, as named in src/admin/dayIssues.js
  page text not null check (page in ('videos', 'campaigns', 'creators', 'businesses', 'money')),
  at timestamptz not null default now(),
  by_name text,
  note text check (length(note) <= 1000)
);
create index on public.issues_done (issue);
alter table public.issues_done enable row level security;
-- The whole team sees what's done, so nobody does it twice. Marking needs that page.
create policy "admins read done issues" on public.issues_done for select to authenticated using (private.is_admin());
create policy "admins mark issues done" on public.issues_done for insert to authenticated with check (private.admin_can(page));
revoke all on public.issues_done from anon, authenticated;
grant select, insert on public.issues_done to authenticated;
