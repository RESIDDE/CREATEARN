-- Fair approval. A business has 24 hours to approve or decline a video; then Createarn's team decides.
-- An approved video is "approved" while its views are counted, until 7 days after it was sent in. Then
-- the server reads the views one last time, checks them and pays the real ones, ready to withdraw.
-- A creator can ask the team, once, to look at a video the business declined.
--
--   awaiting -> approved -> paid | review (team checks the views) | flagged
--            -> declined -> awaiting again, with appealed_at set: the team decides

alter table public.submissions drop constraint submissions_status_check;
alter table public.submissions add constraint submissions_status_check
  check (status in ('awaiting', 'approved', 'declined', 'paid', 'review', 'flagged', 'rejected'));
alter table public.submissions
  add column appealed_at timestamptz,   -- the creator asked the team to look at a decline
  add column appeal_note text,
  add column reminded_at timestamptz,   -- the business was told its time is nearly up
  add column escalated_at timestamptz,  -- the team was told the business didn't answer
  add column count_try_at timestamptz;  -- last time the server went to read the views

-- Only the server sets these (and stats_checked_at).
create or replace function private.guard_submission_numbers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'INSERT' then
      new.stats_checked_at := null; new.count_try_at := null;
      new.appealed_at := null; new.appeal_note := null; new.reminded_at := null; new.escalated_at := null;
    else
      -- Nobody in the app can say the numbers came from TikTok, or change numbers that did.
      new.stats_checked_at := old.stats_checked_at;
      new.count_try_at := old.count_try_at;
      new.appealed_at := old.appealed_at;
      if old.stats_checked_at is not null then new.stats := old.stats; end if;
    end if;
  end if;
  return new;
end $$;

/* ------------------------------------------------------------------ money set aside while counting */

-- `pay` on an approved video is what it has earned so far. It counts as spent, so the money is kept
-- for this creator and can't go to a later video or be refunded while the views are counted.
-- Numbers the server hasn't read itself set nothing aside.
create or replace function private.start_counting() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.campaigns where id = new.campaign_id for update; -- one payment at a time
  new.pay := case when new.stats_checked_at is null then 0 else
    private.pay_for(new.campaign_id, new.creator_id,
      coalesce((new.stats ->> 'views')::numeric, 0) * coalesce((new.stats ->> 'ng')::numeric, 100) / 100, new.id) end;
  new.release_at := null;
  new.count_try_at := null; -- read the views again soon
  return new;
end $$;
create trigger start_counting before update on public.submissions
for each row when (new.status = 'approved' and old.status is distinct from 'approved')
execute function private.start_counting();

-- The trigger above changes `pay` when only the status is set, so watch the status too.
drop trigger sync_spent on public.submissions;
create trigger sync_spent after insert or update of pay, status, campaign_id or delete on public.submissions
for each row execute function private.sync_spent();

/* ------------------------------------------------------------------ deciding */

-- The business says whether the video follows its brief. The views are checked later, on the server
-- (p_check is no longer used; it stays so older copies of the app keep working).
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
  if s.appealed_at is not null or s.submitted_at + interval '24 hours' <= now() then
    raise exception 'Your 24 hours are up, so our team is deciding on this video.' using errcode = 'P0001';
  end if;
  if p_approve then
    update public.submissions set status = 'approved', decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
  else
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'Pick a reason, so the creator knows what went wrong.' using errcode = 'P0001';
    end if;
    update public.submissions set status = 'declined', pay = 0, decline_reason = trim(p_reason),
           decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
  end if;
  return s;
end $$;

-- A creator asks the team to look at a video the business declined. Once per video, within 7 days.
create or replace function public.ask_review(p_sub text, p_note text)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare cr text := private.my_creator(); s public.submissions;
begin
  select * into s from public.submissions where id = p_sub for update;
  if s.id is null or cr is null or s.creator_id <> cr then raise exception 'That video isn''t yours.' using errcode = '42501'; end if;
  if exists (select 1 from public.creators where id = cr and suspended) then raise exception 'This account is suspended.' using errcode = '42501'; end if;
  if s.status <> 'declined' or s.decided_by is distinct from 'business' or s.appealed_at is not null then
    raise exception 'Our team can''t review this video again.' using errcode = 'P0001';
  end if;
  if s.decided_at < now() - interval '7 days' then
    raise exception 'You can only ask within 7 days of the decision.' using errcode = 'P0001';
  end if;
  update public.submissions set status = 'awaiting', appealed_at = now(), appeal_note = nullif(left(trim(p_note), 500), '')
   where id = s.id returning * into s;
  return s;
end $$;
revoke all on function public.ask_review from public, anon;
grant execute on function public.ask_review to authenticated;

/* ------------------------------------------------------------------ counting views and paying */

-- Approved videos whose views should be read now: every 12 hours, and once their 7 days are over
-- (hourly until it works). Each goes to one caller at a time, oldest first.
create or replace function private.counting_due(s public.submissions) returns boolean
language sql stable set search_path = '' as $$
  select s.status = 'approved' and (s.count_try_at is null
    or s.count_try_at < now() - interval '12 hours'
    or (s.submitted_at + interval '7 days' <= now() and s.count_try_at < now() - interval '1 hour'))
$$;

create or replace function public.claim_counting(p_limit int default 10)
returns setof public.submissions language sql security definer set search_path = '' as $$
  update public.submissions u set count_try_at = now()
   where u.id in (
     select s.id from public.submissions s where private.counting_due(s)
      order by s.submitted_at limit least(p_limit, 20) for update skip locked)
  returning u.*
$$;

-- What the server found. Before the 7 days are over it only updates the money set aside. After that
-- the check decides: paid and ready to withdraw, a person looks at it, or not paid.
create or replace function public.settle_video(p_sub text, p_check jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare s public.submissions; v text; payable numeric; amount numeric;
begin
  select * into s from public.submissions where id = p_sub for update;
  if s.id is null or s.status <> 'approved' then return s.status; end if;
  perform 1 from public.campaigns where id = s.campaign_id for update;
  -- Never more views than TikTok counted, and nothing for numbers the server hasn't read.
  payable := case when s.stats_checked_at is null then 0 else
    least(coalesce((p_check ->> 'payableViews')::numeric, 0), coalesce((s.stats ->> 'views')::numeric, 0)) end;
  amount := private.pay_for(s.campaign_id, s.creator_id, payable, s.id);
  if s.submitted_at + interval '7 days' > now() then
    update public.submissions set pay = amount where id = s.id and pay <> amount;
    return 'approved';
  end if;
  v := coalesce(p_check ->> 'verdict', 'review');
  if v not in ('verified', 'review', 'flagged') then v := 'review'; end if;
  if v = 'verified' and s.stats_checked_at is null then v := 'review'; end if;
  if v = 'verified' and exists (select 1 from public.creator_private where creator_id = s.creator_id and standing = 'restricted') then
    v := 'review';
    p_check := jsonb_set(p_check, '{verdict}', '"review"')
      || jsonb_build_object('why', coalesce(p_check -> 'why', '[]'::jsonb) || '[["warn", "This account is under review, so every video is checked by hand."]]'::jsonb);
  end if;
  update public.submissions
     set check_result = p_check,
         status = case when v = 'verified' then 'paid' else v end,
         pay = case when v = 'flagged' then 0 else amount end, -- kept aside while the team looks
         release_at = now()
   where id = s.id returning status into v;
  return v;
end $$;
revoke all on function public.claim_counting, public.settle_video from public, anon, authenticated;
grant execute on function public.claim_counting, public.settle_video to service_role;
revoke all on function private.start_counting, private.counting_due from public, anon, authenticated;

/* ------------------------------------------------------------------ emails */

-- Tell the people on the team who can decide on videos.
create or replace function private.email_team(d jsonb) returns void
language sql security definer set search_path = '' as $$
  select private.queue_email(m.user_id, 'team_videos', d) from public.team_members m
   where m.status = 'active' and m.role in ('owner', 'reviewer') and m.user_id is not null
$$;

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
                          'count_ends', new.submitted_at + interval '7 days',
                          'can_ask', new.status = 'declined' and new.decided_by = 'business' and new.appealed_at is null);
  if new.status = 'awaiting' then
    if tg_op = 'INSERT' then perform private.queue_email(b.user_id, 'video_waiting', d);
    elsif new.appealed_at is not null then
      perform private.email_team(d || jsonb_build_object('why', 'appeal', 'note', new.appeal_note));
    end if;
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status = 'flagged' and new.status = 'rejected' then return null; end if; -- already told
  k := case new.status when 'approved' then 'video_approved' when 'paid' then 'video_paid' when 'review' then 'video_review'
                       when 'declined' then 'video_declined' else 'video_not_paid' end;
  perform private.queue_email(cr.user_id, k, d);
  if new.status = 'review' then perform private.email_team(d || '{"why": "views"}'::jsonb); end if;
  return null;
exception when others then
  raise warning 'notify_submission: %', sqlerrm;
  return null;
end $$;

-- Every 5 minutes: remind businesses with 4 hours left, and tell the team about videos that ran out of time.
create or replace function private.approval_clock() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; n int;
begin
  for r in
    update public.submissions s set reminded_at = now()
      from public.campaigns c join public.businesses b on b.id = c.business_id, public.creators cr
     where c.id = s.campaign_id and cr.id = s.creator_id
       and s.status = 'awaiting' and s.appealed_at is null and s.reminded_at is null
       and s.submitted_at <= now() - interval '20 hours' and s.submitted_at > now() - interval '24 hours'
    returning b.user_id, c.title, cr.name
  loop
    perform private.queue_email(r.user_id, 'video_reminder', jsonb_build_object('campaign', r.title, 'creator', r.name));
  end loop;
  with late as (
    update public.submissions s set escalated_at = now()
     where s.status = 'awaiting' and s.appealed_at is null and s.escalated_at is null
       and s.submitted_at <= now() - interval '24 hours'
    returning 1
  ) select count(*) into n from late;
  if n > 0 then perform private.email_team(jsonb_build_object('why', 'late', 'count', n)); end if;
end $$;
revoke all on function private.email_team, private.approval_clock from public, anon, authenticated;

select cron.schedule('approval-clock', '*/5 * * * *', $$select private.approval_clock()$$);
-- Wakes api/tiktok/settle.js. It takes no instructions: it only works on what claim_counting gives it.
select cron.schedule('count-views', '*/10 * * * *', $$
  select net.http_post(url := 'https://www.createarn.com/api/tiktok/settle', body := '{}'::jsonb, timeout_milliseconds := 60000)
   where exists (select 1 from public.submissions s where private.counting_due(s))
$$);
