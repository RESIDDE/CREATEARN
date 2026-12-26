-- When a campaign's money is nearly finished:
--   under 20% left: creators see a note before they join (in the app), and the business is asked to top up.
--   under 5% left:  no new videos. What's left is for the ones already in.
-- Once every video is counted and decided, money left on a campaign that ran out (often from a video that
-- turned out to be fake) first pays creators who were cut short, then goes back to the business's wallet
-- with our fee on it. Closed campaigns (ended_by) are never touched. Topping up opens a finished one again.

-- The money for creators, without what was sent back; and how much of that nobody has earned yet.
create or replace function private.money_in(c public.campaigns) returns numeric
language sql immutable set search_path = '' as $$ select c.funded * (1 - c.fee / 100) - c.refunded $$;
create or replace function private.money_left(c public.campaigns) returns numeric
language sql immutable set search_path = '' as $$ select greatest(0, c.funded * (1 - c.fee / 100) - c.refunded - c.spent) $$;
revoke all on function private.money_in, private.money_left from public;
grant execute on function private.money_in, private.money_left to anon, authenticated, service_role; -- guard_submission_joining runs as the person

/* ------------------------------------------------------------------ under 20%: ask the business to top up */

-- One email per amount funded, so a top-up can lead to another one later.
create table private.low_told (
  campaign_id text primary key references public.campaigns (id) on delete cascade,
  funded numeric not null
);
alter table private.low_told enable row level security;
revoke all on private.low_told from public, anon, authenticated;

create or replace function private.tell_low(p_campaign text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.campaigns; n int;
begin
  select * into c from public.campaigns where id = p_campaign;
  if c.id is null or c.status not in ('active', 'paused') or c.funded <= 0 or private.money_left(c) < 1
    or private.money_left(c) >= private.money_in(c) * 0.2 then return; end if;
  insert into private.low_told as t (campaign_id, funded) values (c.id, c.funded)
  on conflict (campaign_id) do update set funded = excluded.funded where t.funded <> excluded.funded;
  if not found then return; end if;
  select count(*) into n from public.submissions where campaign_id = c.id and status = 'approved';
  perform private.queue_email((select user_id from public.businesses where id = c.business_id), 'budget_low',
    jsonb_build_object('campaign', c.title, 'left', private.money_left(c) / (1 - c.fee / 100), 'counting', n));
exception when others then
  raise warning 'tell_low: %', sqlerrm; -- never stops a payment
end $$;

create or replace function private.sync_spent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cid text;
begin
  foreach cid in array array_remove(array[
    case when tg_op <> 'INSERT' then old.campaign_id end,
    case when tg_op <> 'DELETE' then new.campaign_id end
  ], null) loop
    update public.campaigns c
       set spent = coalesce((select sum(pay) from public.submissions s where s.campaign_id = c.id), 0)
     where c.id = cid;
    update public.campaigns c
       set status = 'finished'
     where c.id = cid and c.status = 'active'
       and c.funded * (1 - c.fee / 100) - c.spent - c.refunded < 1 and c.funded > 0;
    perform private.tell_low(cid);
  end loop;
  return null;
end $$;

-- Say how many videos are still counting (a top-up now still pays them), and don't call it used up when
-- some of the money is going back.
create or replace function private.notify_campaign() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_email((select user_id from public.businesses where id = new.business_id), 'campaign_finished',
    jsonb_build_object('campaign', new.title, 'spent', new.spent,
      'used_up', new.ended_by is null and new.refunded is not distinct from old.refunded,
      'counting', case when new.ended_by is null then
        (select count(*) from public.submissions where campaign_id = new.id and status = 'approved') else 0 end));
  return null;
exception when others then
  raise warning 'notify_campaign: %', sqlerrm;
  return null;
end $$;

/* ------------------------------------------------------------------ under 5%: no new videos */

create or replace function private.guard_submission_joining() returns trigger
language plpgsql set search_path = '' as $$
declare c public.campaigns; x jsonb; need int; most int; has int; sent int;
begin
  if not private.from_app() or private.is_admin() then return new; end if;
  -- Shared with other videos, but not with close_campaign: a gig can't be closed, and its money sent
  -- back, in the same moment a video is being sent to it.
  perform pg_advisory_xact_lock_shared(hashtextextended('gig/' || new.campaign_id, 0));
  select * into c from public.campaigns where id = new.campaign_id and status = 'active';
  if not found then raise exception 'This campaign is not taking videos right now' using errcode = 'P0001'; end if;
  -- The last 5% is kept for the videos already in, so nobody films for almost nothing.
  if private.money_left(c) < private.money_in(c) * 0.05 then
    raise exception 'This gig''s money is almost finished, so it isn''t taking new videos right now.' using errcode = 'P0001';
  end if;
  x := c.extra;
  need := private.whole(x -> 'minFollowers');
  most := private.whole(x -> 'maxVideos');
  if need > 0 then
    has := private.followers_of(new.creator_id);
    if has is null then
      raise exception 'We couldn''t check your TikTok followers. Refresh TikTok on your Profile page, then try again.' using errcode = 'P0001';
    end if;
    if has < need then
      raise exception 'This gig is for creators with %+ TikTok followers. You have %.',
        to_char(need, 'FM999,999,999,999'), to_char(has, 'FM999,999,999,990') using errcode = 'P0001';
    end if;
  end if;
  if most > 0 then
    -- One at a time per creator and gig, so two sent together can't both slip in.
    perform pg_advisory_xact_lock(hashtextextended(new.campaign_id || '/' || new.creator_id, 0));
    select count(*) into sent from public.submissions where campaign_id = new.campaign_id and creator_id = new.creator_id;
    if sent >= most then
      raise exception 'You''ve sent % videos to this gig, which is the most it takes from one creator.', sent using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- How many other creators' videos are earning from a gig now. Creators can't read each other's videos,
-- so this gives only the number.
create or replace function public.videos_earning(p_campaign text) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.submissions
   where campaign_id = p_campaign and status = 'approved' and creator_id is distinct from private.my_creator()
$$;
revoke all on function public.videos_earning from public, anon;
grant execute on function public.videos_earning to authenticated;

/* ------------------------------------------------------------------ creators who were cut short */

alter table public.submissions
  add column short numeric not null default 0, -- earned but not paid, because the campaign's money ran out
  add column extra_asked_at timestamptz,       -- money came back, but it's a big payout on a gig with no limit: the team decides
  add column extra_decided_at timestamptz,
  add column extra_ok boolean;

-- Only the server sets these.
create or replace function private.guard_submission_numbers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'INSERT' then
      new.stats_checked_at := null; new.count_try_at := null;
      new.appealed_at := null; new.appeal_note := null; new.reminded_at := null; new.escalated_at := null;
      new.referred_at := null; new.refer_note := null;
      new.short := 0; new.extra_asked_at := null; new.extra_decided_at := null; new.extra_ok := null;
    else
      -- Nobody in the app can say the numbers came from TikTok, or change numbers that did.
      new.stats_checked_at := old.stats_checked_at;
      new.count_try_at := old.count_try_at;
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

-- Worked out once, as the video is paid, from the terms at that moment. A later pay rise or top-up
-- doesn't make a video that was paid in full look short.
create or replace function private.mark_short() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.campaigns; pool numeric; mine numeric; due numeric;
begin
  select * into c from public.campaigns where id = new.campaign_id;
  pool := c.funded * (1 - c.fee / 100);
  select coalesce(sum(pay), 0) into mine from public.submissions
   where campaign_id = c.id and creator_id = new.creator_id and id <> new.id;
  due := greatest(0, least(coalesce((new.check_result ->> 'payableViews')::numeric, 0), coalesce((new.stats ->> 'views')::numeric, 0))) / 1000 * c.rate;
  due := least(due, greatest(0, pool * c.cap_pct / 100 - mine),
    case when c.max_per_video > 0 then c.max_per_video else due end,
    case when c.video_pct > 0 then pool * c.video_pct / 100 else due end);
  new.short := greatest(0, round(due - new.pay, 2));
  return new;
end $$;
revoke all on function private.mark_short from public, anon, authenticated;
create trigger mark_short before update on public.submissions
for each row when (new.status = 'paid' and old.status is distinct from 'paid')
execute function private.mark_short();

/* ------------------------------------------------------------------ what's left at the end */

-- A video that could still earn: waiting for a decision, being counted or checked, or declined by the
-- business while the creator can still ask our team to look (7 days).
create or replace function private.still_open(p_campaign text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.submissions s where s.campaign_id = p_campaign
    and (s.status in ('awaiting', 'approved', 'review', 'flagged')
      or (s.status = 'declined' and s.decided_by = 'business' and s.appealed_at is null and s.decided_at > now() - interval '7 days')))
$$;

-- What a video that was cut short can be paid now: what it's owed, within what's left and its limits.
create or replace function private.extra_for(p_sub text) returns numeric
language sql stable security definer set search_path = '' as $$
  select greatest(0, least(s.short, private.pay_for(s.campaign_id, s.creator_id, 1e12, s.id) - s.pay))
    from public.submissions s where s.id = p_sub
$$;

create or replace function private.pay_extra(p_sub text, p_extra numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.submissions;
begin
  update public.submissions set pay = pay + p_extra, short = short - p_extra where id = p_sub returning * into s;
  perform private.queue_email((select user_id from public.creators where id = s.creator_id), 'video_extra',
    jsonb_build_object('campaign', (select title from public.campaigns where id = s.campaign_id), 'extra', p_extra, 'pay', s.pay));
end $$;

create or replace function private.wind_up(p_campaign text) returns numeric
language plpgsql security definer set search_path = '' as $$
declare b text; c public.campaigns; s record; extra numeric; mine numeric; share numeric; left_ numeric; back numeric;
begin
  select business_id into b from public.campaigns where id = p_campaign;
  if b is null then return 0; end if;
  -- The same order as everything else that moves money: business, gig, videos, campaign.
  perform 1 from public.businesses where id = b for update;
  perform pg_advisory_xact_lock(hashtextextended('gig/' || p_campaign, 0)); -- no new video can arrive meanwhile
  perform 1 from public.submissions where campaign_id = p_campaign order by id for update;
  select * into c from public.campaigns where id = p_campaign for update;
  if c.ended_by is not null or c.funded <= 0 or private.money_left(c) < 1 or private.still_open(c.id)
    or not (c.status = 'finished' or (c.status = 'active' and private.money_left(c) < private.money_in(c) * 0.05)) then
    return 0;
  end if;

  -- 1. Creators who were cut short, oldest video first.
  select cap_pct into share from public.settings where id = 1;
  for s in
    select x.*, cr.user_id, cr.name as creator_name
      from public.submissions x join public.creators cr on cr.id = x.creator_id
     where x.campaign_id = c.id and x.status = 'paid' and x.short >= 1 and not coalesce(cr.suspended, false)
       and not exists (select 1 from public.creator_private p where p.creator_id = cr.id and p.standing = 'restricted')
     order by x.submitted_at, x.id
  loop
    extra := private.extra_for(s.id);
    if extra < 1 then continue; end if;
    -- With no limit per creator, a person looks before anyone gets more than the usual share, as in
    -- settle_video. Until they decide, nothing else moves: this video has first claim on the money.
    if c.cap_pct >= 100 and s.extra_ok is not true then
      select coalesce(sum(pay), 0) into mine from public.submissions where campaign_id = c.id and creator_id = s.creator_id;
      if mine + extra > c.funded * (1 - c.fee / 100) * share / 100 then
        if s.extra_asked_at is null then
          update public.submissions set extra_asked_at = now() where id = s.id;
          perform private.email_team(jsonb_build_object('why', 'extra', 'creator', s.creator_name, 'campaign', c.title, 'pay', s.pay, 'extra', extra));
        end if;
        return 0;
      end if;
    end if;
    perform private.pay_extra(s.id, extra);
  end loop;

  -- 2. The rest goes back to the business, with our fee on it.
  select * into c from public.campaigns where id = p_campaign;
  left_ := private.money_left(c);
  if left_ < 1 then return 0; end if;
  back := round(left_ / (1 - c.fee / 100), 2);
  update public.campaigns
     set status = 'finished', refunded = refunded + left_, refunded_fee = refunded_fee + greatest(0, back - left_)
   where id = c.id;
  insert into public.topups (business_id, campaign_id, amount, fee, reference, kind, note)
  values (b, c.id, back, greatest(0, back - left_), 'LFT_' || upper(private.new_id('')), 'refund', 'Left over from “' || c.title || '”');
  return back;
end $$;

create or replace function private.wind_up_all() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select c.id from public.campaigns c
    where c.ended_by is null and c.funded > 0 and private.money_left(c) >= 1
      and (c.status = 'finished' or (c.status = 'active' and private.money_left(c) < private.money_in(c) * 0.05))
      and not private.still_open(c.id)
  loop
    begin
      perform private.wind_up(r.id);
    exception when others then
      raise warning 'wind_up %: %', r.id, sqlerrm; -- one campaign never holds up the rest
    end;
  end loop;
end $$;
revoke all on function private.tell_low, private.still_open, private.extra_for, private.pay_extra, private.wind_up, private.wind_up_all from public, anon, authenticated;

-- The team's answer on a big extra payment. Yes: it's paid now. No: the video keeps what it was paid.
-- Either way the campaign can then be wound up. Returns the extra paid.
create or replace function public.decide_extra(p_sub text, p_pay boolean) returns numeric
language plpgsql security definer set search_path = '' as $$
declare cid text; s public.submissions; m public.team_members; extra numeric := 0; label text;
begin
  if not private.admin_can('videos') then raise exception 'You don''t have access to do this. Ask the main admin.' using errcode = '42501'; end if;
  if p_pay is null then raise exception 'Say yes or no.' using errcode = 'P0001'; end if;
  select campaign_id into cid from public.submissions where id = p_sub;
  -- The same order as wind_up.
  perform 1 from public.businesses where id = (select business_id from public.campaigns where id = cid) for update;
  perform pg_advisory_xact_lock(hashtextextended('gig/' || cid, 0));
  perform 1 from public.submissions where campaign_id = cid order by id for update;
  perform 1 from public.campaigns where id = cid for update;
  select * into s from public.submissions where id = p_sub;
  if s.id is null or s.status <> 'paid' or s.extra_asked_at is null or s.extra_decided_at is not null then
    raise exception 'This has already been decided.' using errcode = 'P0001';
  end if;
  update public.submissions set extra_decided_at = now(), extra_ok = p_pay, short = case when p_pay then short else 0 end where id = s.id;
  if p_pay then
    extra := private.extra_for(s.id);
    if extra >= 1 then perform private.pay_extra(s.id, extra); else extra := 0; end if;
  end if;
  select * into m from public.team_members where user_id = auth.uid();
  select cr.name || ' · ' || c.title into label from public.creators cr, public.campaigns c where cr.id = s.creator_id and c.id = cid;
  insert into public.audit_log (by_member, by_name, role, action, target, detail, amount)
  values (m.id, coalesce(nullif(m.name, ''), m.email), m.role, case when p_pay then 'Paid the rest of a video' else 'Refused extra pay' end,
          jsonb_build_object('type', 'video', 'id', s.id, 'label', label),
          'The gig''s money ran out before this video was paid in full', nullif(extra, 0));
  perform private.wind_up(cid);
  return extra;
end $$;
revoke all on function public.decide_extra from public, anon;
grant execute on function public.decide_extra to authenticated;

select cron.schedule('wind-up', '23 * * * *', $$select private.wind_up_all()$$);

-- The refund email says why the money came back.
create or replace function private.notify_topup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select user_id from public.businesses where id = new.business_id);
begin
  if new.kind is null and new.amount > 0 then
    perform private.queue_email(uid, 'wallet_funded',
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'note', new.note));
  elsif new.kind = 'refund' and new.amount > 0 then
    perform private.queue_email(uid, 'wallet_refund',
      jsonb_build_object('amount', new.amount, 'left_over', new.reference like 'LFT\_%',
        'campaign', (select title from public.campaigns where id = new.campaign_id)));
  end if;
  return null;
exception when others then
  raise warning 'notify_topup: %', sqlerrm;
  return null;
end $$;
