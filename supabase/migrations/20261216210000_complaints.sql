-- Complaints: a creator or business writes to the team from Help, and the team answers from the
-- admin's Complaints page. Each one is a conversation. Everything is written by the functions below,
-- so nobody can write as someone else. Suspended accounts can still write.

alter table public.team_members drop constraint team_members_pages_check;
alter table public.team_members add constraint team_members_pages_check
  check (pages <@ '{overview,videos,campaigns,creators,businesses,money,complaints,audit,settings}'::text[]);

create table public.complaints (
  id text primary key default private.new_id('h'),
  creator_id text references public.creators (id) on delete cascade,
  business_id text references public.businesses (id) on delete cascade,
  kind text not null check (length(kind) between 1 and 40),    -- from src/lib/complaints.js
  topic text not null check (length(topic) between 1 and 100), -- what they picked, as they read it
  campaign_id text references public.campaigns (id) on delete set null,
  submission_id text references public.submissions (id) on delete set null,
  created_at timestamptz not null default now(),
  asked_at timestamptz not null default now(), -- since when they've been (or were last) waiting for us
  answered_at timestamptz,                     -- when we answered or it was closed; null while they wait
  closed_at timestamptz,
  seen_at timestamptz not null default now(),  -- when they last read it
  check ((creator_id is null) <> (business_id is null))
);
create index on public.complaints (creator_id);
create index on public.complaints (business_id);
create index on public.complaints (campaign_id);
create index on public.complaints (submission_id);
create index on public.complaints (asked_at) where answered_at is null;

create table public.complaint_messages (
  id text primary key default private.new_id('g'),
  complaint_id text not null references public.complaints (id) on delete cascade,
  from_team boolean not null,
  by_name text,
  text text not null check (length(text) between 1 and 2000),
  at timestamptz not null default now()
);
create index on public.complaint_messages (complaint_id, at);

alter table public.complaints enable row level security;
alter table public.complaint_messages enable row level security;
create policy "own complaints and the team's" on public.complaints for select to authenticated
  using (creator_id = private.my_creator() or business_id = private.my_business() or private.admin_can('complaints'));
create policy "messages of complaints you can see" on public.complaint_messages for select to authenticated
  using (exists (select 1 from public.complaints c where c.id = complaint_id)); -- that table's own policy applies
revoke all on public.complaints, public.complaint_messages from anon, authenticated;
grant select on public.complaints, public.complaint_messages to authenticated;

/* ---- emails ---- */

create function private.email_complaint(c public.complaints, p_text text) returns void
language sql security definer set search_path = '' as $$
  select private.queue_email(m.user_id, 'team_complaint', jsonb_build_object(
      'who', coalesce((select name from public.creators where id = c.creator_id), (select name from public.businesses where id = c.business_id)),
      'side', case when c.creator_id is null then 'business' else 'creator' end, 'topic', c.topic, 'text', p_text))
    from public.team_members m
   where m.status = 'active' and (m.role = 'owner' or 'complaints' = any (m.pages)) and m.user_id is not null
$$;
revoke all on function private.email_complaint from public, anon, authenticated;

/* ---- writing ---- */

-- The caller's complaint, locked; or an error if it isn't theirs.
create function private.my_complaint(p_id text) returns public.complaints
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  select * into c from public.complaints
   where id = p_id and (creator_id = private.my_creator() or business_id = private.my_business()) for update;
  if c.id is null then raise exception 'We couldn''t find that complaint.' using errcode = 'P0002'; end if;
  return c;
end $$;
revoke all on function private.my_complaint from public, anon, authenticated;

create function public.open_complaint(p_kind text, p_topic text, p_text text, p_campaign text default null, p_submission text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  cr text := case when b is null then private.my_creator() end;
  c public.complaints;
  said text := nullif(btrim(p_text), '');
begin
  if b is null and cr is null then raise exception 'Log in to write to us.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('complaint' || coalesce(b, cr)));
  if (select count(*) from public.complaints where (creator_id = cr or business_id = b) and closed_at is null and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve sent us 10 complaints today. Add to one of those instead, and we''ll answer there.' using errcode = 'P0001';
  end if;
  if p_submission is not null and not exists (
    select 1 from public.submissions s join public.campaigns k on k.id = s.campaign_id
     where s.id = p_submission and (s.creator_id = cr or k.business_id = b)
  ) then raise exception 'We couldn''t find that video.' using errcode = 'P0002'; end if;
  if p_campaign is not null and not exists (
    select 1 from public.campaigns k where k.id = p_campaign and (k.business_id = b or (cr is not null and k.status <> 'draft'))
  ) then raise exception 'We couldn''t find that campaign.' using errcode = 'P0002'; end if;

  insert into public.complaints (creator_id, business_id, kind, topic, campaign_id, submission_id)
  values (cr, b, p_kind, btrim(p_topic), coalesce(p_campaign, (select campaign_id from public.submissions where id = p_submission)), p_submission)
  returning * into c;
  insert into public.complaint_messages (complaint_id, from_team, by_name, text)
  values (c.id, false, coalesce((select name from public.creators where id = cr), (select name from public.businesses where id = b)), coalesce(said, c.topic));
  perform private.email_complaint(c, said);
  return c.id;
end $$;

-- They write again. If we'd answered or closed it, it's waiting for us again from now.
create function public.add_to_complaint(p_id text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints := private.my_complaint(p_id);
begin
  if (select count(*) from public.complaint_messages where complaint_id = c.id and not from_team and at > now() - interval '1 hour') >= 20 then
    raise exception 'That''s a lot of messages in an hour. Give us a little time to answer.' using errcode = 'P0001';
  end if;
  insert into public.complaint_messages (complaint_id, from_team, by_name, text)
  values (c.id, false, coalesce((select name from public.creators where id = c.creator_id), (select name from public.businesses where id = c.business_id)), btrim(p_text));
  if c.answered_at is not null then
    update public.complaints set asked_at = now(), answered_at = null, closed_at = null, seen_at = now() where id = c.id;
    perform private.email_complaint(c, btrim(p_text));
  end if;
end $$;

-- "This is sorted": they close it themselves.
create function public.settle_complaint(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints := private.my_complaint(p_id);
begin
  update public.complaints set closed_at = now(), answered_at = coalesce(answered_at, now()), seen_at = now() where id = c.id and closed_at is null;
end $$;

create function public.see_complaint(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints := private.my_complaint(p_id);
begin
  update public.complaints set seen_at = now() where id = c.id;
end $$;

-- The team: reply, close, or both at once (with p_text null it just closes). Logged like every admin action.
create function public.answer_complaint(p_id text, p_text text, p_close boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.complaints;
  m public.team_members;
  said text := nullif(btrim(p_text), '');
  who text;
begin
  if not private.admin_can('complaints') then raise exception 'You don''t have access to do this. Ask the main admin.' using errcode = '42501'; end if;
  if said is null and not p_close then raise exception 'Write a reply first.' using errcode = 'P0001'; end if;
  select * into c from public.complaints where id = p_id for update;
  if c.id is null then raise exception 'That complaint no longer exists.' using errcode = 'P0002'; end if;
  select * into m from public.team_members where user_id = auth.uid();
  who := coalesce((select name from public.creators where id = c.creator_id), (select name from public.businesses where id = c.business_id));

  if said is not null then
    insert into public.complaint_messages (complaint_id, from_team, by_name, text) values (c.id, true, coalesce(nullif(m.name, ''), 'Createarn'), said);
    perform private.queue_email(
      coalesce((select user_id from public.creators where id = c.creator_id), (select user_id from public.businesses where id = c.business_id)),
      'complaint_reply', jsonb_build_object('topic', c.topic, 'text', said, 'side', case when c.creator_id is null then 'business' else 'creator' end));
  end if;
  update public.complaints
     set answered_at = case when said is not null or answered_at is null then now() else answered_at end,
         closed_at = case when p_close then now() when said is not null then null else closed_at end
   where id = c.id;
  insert into public.audit_log (by_member, by_name, role, action, target, detail)
  values (m.id, coalesce(nullif(m.name, ''), m.email), m.role,
          case when said is null then 'Closed complaint' when p_close then 'Replied and closed complaint' else 'Replied to complaint' end,
          jsonb_build_object('type', 'complaint', 'id', c.id, 'label', who), c.topic || coalesce(' · ' || left(said, 300), ''));
end $$;

revoke all on function public.open_complaint, public.add_to_complaint, public.settle_complaint, public.see_complaint, public.answer_complaint from public, anon;
grant execute on function public.open_complaint, public.add_to_complaint, public.settle_complaint, public.see_complaint, public.answer_complaint to authenticated;
