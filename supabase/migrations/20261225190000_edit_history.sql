-- 1. Every edit to a gig or a business's details keeps what was there before. Only that business and
--    the team can read it, and nobody can change or delete it from the app: a trigger writes it.
-- 2. A creator isn't turned down for something the business only just added. If the brief changed in
--    the 24 hours before a video was sent, or since, the business can still approve it, but declining
--    passes it to the team, who see both versions.

create table public.edits (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('campaign', 'business')),
  ref_id text not null,             -- the campaign or business
  business_id text not null references public.businesses (id) on delete cascade,
  at timestamptz not null default now(),
  by text not null check (by in ('business', 'admin', 'server')),
  live boolean not null default false,  -- the gig had money, so creators could see it
  brief boolean not null default false, -- it changed what creators must make (private.brief_fields)
  changes jsonb not null            -- { field: { from, to } }, with the app's field names
);
create index edits_ref on public.edits (kind, ref_id, at desc);
create index edits_business on public.edits (business_id);

alter table public.edits enable row level security;
revoke all on public.edits from anon, authenticated;
grant select on public.edits to authenticated;
grant all on public.edits to service_role;
create policy "its business and admins read edits" on public.edits for select to authenticated
  using (business_id = (select private.my_business()) or (select private.is_admin()));

/* ------------------------------------------------------------------ what changed */

-- Empty values all mean "nothing there", so null -> "" isn't an edit.
create or replace function private.plain(v jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when v is null or v in ('null', '""', '[]', '{}', 'false') then null
    when jsonb_typeof(v) = 'object' then
      (select jsonb_object_agg(e.key, e.value) from jsonb_each(v) e where e.value not in ('null', '""', '[]', '{}', 'false'))
    else v end
$$;

create or replace function private.changes(a jsonb, b jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object('from', a -> k, 'to', b -> k)), '{}'::jsonb)
    from (select jsonb_object_keys(a) k union select jsonb_object_keys(b)) keys
   where private.plain(a -> k) is distinct from private.plain(b -> k)
$$;

-- What a creator films and posts by. The same list is in src/lib/edits.js.
create or replace function private.brief_fields() returns text[]
language sql immutable set search_path = '' as $$
  select array['title', 'brief', 'points', 'hashtag', 'hashtags', 'tagHandles', 'collab', 'length', 'assets', 'address', 'links', 'whatsapp']
$$;

create or replace function private.campaign_terms(c public.campaigns) returns jsonb
language sql immutable set search_path = '' as $$
  select (coalesce(c.extra, '{}'::jsonb) - array['editedAt', 'pausedAt', 'materials', 'budget'])
    || jsonb_build_object('title', c.title, 'brief', c.brief, 'hashtag', c.hashtag, 'platforms', to_jsonb(c.platforms),
         'category', c.category, 'rate', c.rate, 'adRights', c.ad_rights,
         'fee', c.fee, 'capPct', c.cap_pct, 'videoPct', c.video_pct, 'maxPerVideo', c.max_per_video)
$$;

create or replace function private.edited_by(p_business text) returns text
language sql stable set search_path = '' as $$
  select case when private.my_business() = p_business then 'business' when private.is_admin() then 'admin' else 'server' end
$$;

create or replace function private.keep_campaign_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb := private.changes(private.campaign_terms(old), private.campaign_terms(new));
begin
  if d <> '{}'::jsonb then
    insert into public.edits (kind, ref_id, business_id, by, live, brief, changes)
    values ('campaign', new.id, new.business_id, private.edited_by(new.business_id), old.funded > 0, d ?| private.brief_fields(), d);
  end if;
  return null;
end $$;
create trigger keep_campaign_edit after update on public.campaigns
for each row when (old.* is distinct from new.*) execute function private.keep_campaign_edit();

create or replace function private.keep_business_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb := private.changes(
  coalesce(old.extra, '{}'::jsonb) || jsonb_build_object('name', old.name, 'area', old.area, 'category', old.category),
  coalesce(new.extra, '{}'::jsonb) || jsonb_build_object('name', new.name, 'area', new.area, 'category', new.category));
begin
  if d <> '{}'::jsonb then
    insert into public.edits (kind, ref_id, business_id, by, changes) values ('business', new.id, new.id, private.edited_by(new.id), d);
  end if;
  return null;
end $$;
create trigger keep_business_edit after update on public.businesses
for each row when (old.* is distinct from new.*) execute function private.keep_business_edit();

create or replace function private.keep_contact_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb := private.changes(jsonb_build_object('email', old.email, 'phone', old.phone), jsonb_build_object('email', new.email, 'phone', new.phone));
begin
  if d <> '{}'::jsonb then
    insert into public.edits (kind, ref_id, business_id, by, changes)
    values ('business', new.business_id, new.business_id, private.edited_by(new.business_id), d);
  end if;
  return null;
end $$;
create trigger keep_contact_edit after update on public.business_private
for each row when (old.* is distinct from new.*) execute function private.keep_contact_edit();

/* ------------------------------------------------------------------ fair to creators */

alter table public.submissions
  add column referred_at timestamptz, -- the business wanted to decline it just after changing the brief: the team decides
  add column refer_note text;         -- what the business said was wrong

-- Only the server sets these (and stats_checked_at).
create or replace function private.guard_submission_numbers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'INSERT' then
      new.stats_checked_at := null; new.count_try_at := null;
      new.appealed_at := null; new.appeal_note := null; new.reminded_at := null; new.escalated_at := null;
      new.referred_at := null; new.refer_note := null;
    else
      -- Nobody in the app can say the numbers came from TikTok, or change numbers that did.
      new.stats_checked_at := old.stats_checked_at;
      new.count_try_at := old.count_try_at;
      new.appealed_at := old.appealed_at;
      new.referred_at := old.referred_at;
      new.refer_note := old.refer_note;
      if old.stats_checked_at is not null then new.stats := old.stats; end if;
    end if;
  end if;
  return new;
end $$;

-- The brief changed less than 24 hours before this video was sent, or after it was.
create or replace function private.brief_just_changed(s public.submissions) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.edits e
    where e.kind = 'campaign' and e.ref_id = s.campaign_id and e.live and e.brief and e.at > s.submitted_at - interval '24 hours')
$$;

create or replace function public.decide_video(p_sub text, p_approve boolean, p_reason text, p_check jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  s public.submissions;
  c public.campaigns;
begin
  select * into s from public.submissions where id = p_sub for update;
  if s.id is null then raise exception 'That video no longer exists.' using errcode = 'P0001'; end if;
  select * into c from public.campaigns where id = s.campaign_id;
  if b is null or c.business_id <> b then raise exception 'That video isn''t on your campaign.' using errcode = '42501'; end if;
  if s.status <> 'awaiting' then raise exception 'This video has already been decided.' using errcode = 'P0001'; end if;
  if s.referred_at is not null then raise exception 'Our team is deciding on this video.' using errcode = 'P0001'; end if;
  if s.appealed_at is not null or s.submitted_at + interval '24 hours' <= now() then
    raise exception 'Your 24 hours are up, so our team is deciding on this video.' using errcode = 'P0001';
  end if;
  if p_approve then
    update public.submissions set status = 'approved', decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
    return s;
  end if;
  if length(coalesce(trim(p_reason), '')) < 15 then
    raise exception 'Tell the creator what''s wrong, so they can fix it next time.' using errcode = 'P0001';
  end if;
  if private.brief_just_changed(s) then
    update public.submissions set referred_at = now(), refer_note = left(trim(p_reason), 1000)
     where id = s.id returning * into s;
    perform private.email_team(jsonb_build_object('why', 'brief', 'campaign', c.title, 'note', s.refer_note,
      'business', (select name from public.businesses where id = c.business_id),
      'creator', (select name from public.creators where id = s.creator_id)));
    return s;
  end if;
  update public.submissions set status = 'declined', pay = 0, decline_reason = left(trim(p_reason), 1000),
         decided_by = 'business', decided_at = now()
   where id = s.id returning * into s;
  return s;
end $$;

-- As before, but a video the business passed to the team is left alone: the team already knows.
create or replace function private.approval_clock() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; n int;
begin
  for r in
    update public.submissions s set reminded_at = now()
      from public.campaigns c join public.businesses b on b.id = c.business_id, public.creators cr
     where c.id = s.campaign_id and cr.id = s.creator_id
       and s.status = 'awaiting' and s.appealed_at is null and s.referred_at is null and s.reminded_at is null
       and s.submitted_at <= now() - interval '20 hours' and s.submitted_at > now() - interval '24 hours'
    returning b.user_id, c.title, cr.name
  loop
    perform private.queue_email(r.user_id, 'video_reminder', jsonb_build_object('campaign', r.title, 'creator', r.name));
  end loop;
  with late as (
    update public.submissions s set escalated_at = now()
     where s.status = 'awaiting' and s.appealed_at is null and s.referred_at is null and s.escalated_at is null
       and s.submitted_at <= now() - interval '24 hours'
    returning 1
  ) select count(*) into n from late;
  if n > 0 then perform private.email_team(jsonb_build_object('why', 'late', 'count', n)); end if;
end $$;

revoke all on function private.plain, private.changes, private.brief_fields, private.campaign_terms, private.edited_by,
  private.keep_campaign_edit, private.keep_business_edit, private.keep_contact_edit, private.brief_just_changed
  from public, anon, authenticated;
