-- Videos TikTok no longer lists: deleted, made private, or taken down.
--  * While a video still counts, missing_at says since when. The creator is emailed at once, and the
--    business and our team see it too. It still only comes to our team on day 7, as before.
--  * For 30 days after a video is paid, we look once a day whether it's still up. That's kept in a table
--    only our team can read: it's a warning on the creator's account check, and never takes money back.

alter table public.submissions add column missing_at timestamptz;

create table public.paid_checks (
  submission_id text primary key references public.submissions (id) on delete cascade,
  tried_at timestamptz not null default now(),
  gone_at timestamptz -- since when TikTok doesn't list it; empty again if it comes back
);
alter table public.paid_checks enable row level security;
revoke all on public.paid_checks from anon, authenticated;
grant select on public.paid_checks to authenticated;
grant all on public.paid_checks to service_role;
create policy "only admins read checks on paid videos" on public.paid_checks for select to authenticated using (private.is_admin());

/* ------------------------------------------------------------------ what the server found */

-- Called each time the server asks TikTok about a video. Returns since when it's missing, for a video
-- that still counts. For a paid one it returns nothing: the answer could reach the creator.
create function public.mark_video_seen(p_sub text, p_seen boolean) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare s public.submissions;
begin
  select * into s from public.submissions where id = p_sub for update;
  if p_seen then
    update public.submissions set missing_at = null where id = s.id and missing_at is not null;
    update public.paid_checks set gone_at = null where submission_id = s.id and gone_at is not null;
    return null;
  end if;
  if s.status in ('awaiting', 'approved', 'review', 'flagged') then
    update public.submissions set missing_at = coalesce(missing_at, now()) where id = s.id returning * into s;
    return s.missing_at;
  end if;
  -- Missing before it was paid means our team knew, and paid anyway. That's not held against the creator.
  if s.status = 'paid' and s.pay > 0 and s.missing_at is null then
    insert into public.paid_checks as p (submission_id, gone_at) values (s.id, now())
    on conflict (submission_id) do update set gone_at = coalesce(p.gone_at, now());
  end if;
  return null;
end $$;

-- Paid videos to look at now: once a day each, from the day after they're paid until 30 days after.
create function public.claim_paid_checks(p_limit int default 10) returns setof public.submissions
language sql security definer set search_path = '' as $$
  with due as (
    select s.id from public.submissions s left join public.paid_checks p on p.submission_id = s.id
     where s.status = 'paid' and s.pay > 0 and s.platform = 'TikTok' and s.missing_at is null
       and s.release_at > now() - interval '30 days'
       and coalesce(p.tried_at, s.release_at) < now() - interval '1 day'
     order by coalesce(p.tried_at, s.release_at) limit least(p_limit, 20)
  ), claimed as (
    insert into public.paid_checks (submission_id) select id from due
    on conflict (submission_id) do update set tried_at = now()
    returning submission_id
  )
  select s.* from public.submissions s join claimed on claimed.submission_id = s.id
$$;
revoke all on function public.mark_video_seen, public.claim_paid_checks from public, anon, authenticated;
grant execute on function public.mark_video_seen, public.claim_paid_checks to service_role;

/* ------------------------------------------------------------------ nobody in the app can set it */

create or replace function private.guard_submission_numbers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'INSERT' then
      new.stats_checked_at := null; new.count_try_at := null; new.missing_at := null;
      new.appealed_at := null; new.appeal_note := null; new.reminded_at := null; new.escalated_at := null;
      new.referred_at := null; new.refer_note := null;
      new.short := 0; new.extra_asked_at := null; new.extra_decided_at := null; new.extra_ok := null;
    else
      -- Nobody in the app can say the numbers came from TikTok, or change numbers that did.
      new.stats_checked_at := old.stats_checked_at;
      new.count_try_at := old.count_try_at;
      new.missing_at := old.missing_at;
      new.appealed_at := old.appealed_at;
      new.referred_at := old.referred_at;
      new.refer_note := old.refer_note;
      new.short := old.short;
      new.extra_asked_at := old.extra_asked_at; new.extra_decided_at := old.extra_decided_at; new.extra_ok := old.extra_ok;
      if old.stats_checked_at is not null then new.stats := old.stats; end if;
    end if;
  end if;
  return new;
end $$;

/* ------------------------------------------------------------------ emails */

-- "We can't find your video": while its views are still being counted, so putting it back helps.
create function private.notify_missing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_email((select user_id from public.creators where id = new.creator_id), 'video_missing',
    jsonb_build_object('campaign', (select title from public.campaigns where id = new.campaign_id)));
  return null;
exception when others then
  raise warning 'notify_missing: %', sqlerrm;
  return null;
end $$;
revoke all on function private.notify_missing from public, anon, authenticated;
create trigger notify_missing after update on public.submissions
for each row when (new.missing_at is not null and new.status = 'approved'
  and (old.missing_at is null or old.status <> 'approved') and new.submitted_at + interval '7 days' > now())
execute function private.notify_missing();

-- As before, plus "missing", so the "we're checking your video" email can ask them to put it back.
create or replace function private.notify_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.campaigns; b public.businesses; cr public.creators; d jsonb; k text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  select * into c from public.campaigns where id = new.campaign_id;
  select * into b from public.businesses where id = c.business_id;
  select * into cr from public.creators where id = new.creator_id;
  d := jsonb_build_object('campaign', c.title, 'business', b.name, 'creator', cr.name,
                          'pay', new.pay, 'reason', new.decline_reason, 'release_at', new.release_at,
                          'count_ends', new.submitted_at + interval '7 days', 'missing', new.missing_at is not null,
                          'can_ask', new.status = 'declined' and new.decided_by = 'business' and new.appealed_at is null);
  if new.status = 'awaiting' then
    if tg_op = 'INSERT' then perform private.queue_email(b.user_id, 'video_waiting', d);
    elsif new.appealed_at is not null then
      perform private.email_team(d || jsonb_build_object('why', 'appeal', 'note', new.appeal_note));
    end if;
    return null;
  end if;
  -- They were told when it was flagged. Write again only if our team gave a reason.
  if tg_op = 'UPDATE' and old.status = 'flagged' and new.status = 'rejected' and new.decline_reason is null then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'paid' and new.status = 'rejected' and old.pay > 0 then d := d || jsonb_build_object('took_back', old.pay); end if;
  k := case new.status when 'approved' then 'video_approved' when 'paid' then 'video_paid' when 'review' then 'video_review'
                       when 'declined' then 'video_declined' else 'video_not_paid' end;
  perform private.queue_email(cr.user_id, k, d);
  if new.status = 'review' then perform private.email_team(d || '{"why": "views"}'::jsonb); end if;
  return null;
exception when others then
  raise warning 'notify_submission: %', sqlerrm;
  return null;
end $$;
