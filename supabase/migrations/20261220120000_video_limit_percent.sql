-- The most one video can earn is now a share of the campaign's money for creators (video_pct),
-- not a fixed naira amount. A fixed amount only made sense for some budgets: ₦100,000 is no limit
-- on a ₦500,000 campaign and a tiny one on ₦10,000,000. A share grows with the budget when the
-- business tops up, so a video's limit only ever goes up.
-- Older campaigns keep their naira limit (max_per_video). If a campaign has both, the smaller wins.

alter table public.campaigns
  add column video_pct numeric not null default 0 check (video_pct >= 0 and video_pct <= 100); -- 0: no limit

create or replace function private.pay_for(p_campaign text, p_creator text, p_views numeric, p_exclude text)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare
  c public.campaigns;
  pool numeric; spent numeric; mine numeric; due numeric;
begin
  select * into c from public.campaigns where id = p_campaign;
  pool := c.funded * (1 - c.fee / 100);
  select coalesce(sum(pay), 0) into spent from public.submissions where campaign_id = c.id and id <> p_exclude;
  select coalesce(sum(pay), 0) into mine from public.submissions where campaign_id = c.id and creator_id = p_creator and id <> p_exclude;
  due := greatest(coalesce(p_views, 0), 0) / 1000 * c.rate;
  return round(greatest(0, least(
    due,
    greatest(0, pool - spent - c.refunded),
    greatest(0, pool * c.cap_pct / 100 - mine),
    case when c.max_per_video > 0 then c.max_per_video else due end,
    case when c.video_pct > 0 then pool * c.video_pct / 100 else due end
  )), 2); -- to the kobo
end $$;

-- A business sets the share when it makes the campaign; it can't be above the per-creator cap,
-- and it can't be changed once the campaign exists.
create or replace function private.guard_campaign() returns trigger
language plpgsql set search_path = '' as $$
declare s public.settings;
begin
  if not private.from_app() or private.admin_can('campaigns') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select * into s from public.settings where id = 1;
    if exists (select 1 from public.businesses where id = new.business_id and suspended) then
      raise exception 'This account is suspended.' using errcode = '42501';
    end if;
    new.fee := s.fee;
    new.cap_pct := s.cap_pct;
    new.rate := least(1500, greatest(200, round(coalesce(new.rate, s.rate))));
    new.video_pct := least(greatest(coalesce(new.video_pct, 0), 0), s.cap_pct);
    if new.video_pct >= s.cap_pct then new.video_pct := 0; end if; -- at the cap it adds nothing
    new.max_per_video := 0; -- new campaigns use video_pct
    new.funded := 0; new.refunded := 0; new.refunded_fee := 0; new.spent := 0;
    new.status := 'draft';
    new.ended_by := null;
    new.created_at := now();
    if new.hashtag !~ '^#' then new.hashtag := '#' || new.hashtag; end if;
    return new;
  end if;
  if new.funded is distinct from old.funded or new.refunded is distinct from old.refunded
     or new.refunded_fee is distinct from old.refunded_fee or new.spent is distinct from old.spent
     or new.fee is distinct from old.fee or new.cap_pct is distinct from old.cap_pct
     or new.rate is distinct from old.rate or new.business_id is distinct from old.business_id
     or new.id is distinct from old.id or new.ended_by is distinct from old.ended_by
     or new.max_per_video is distinct from old.max_per_video
     or new.video_pct is distinct from old.video_pct then
    raise exception 'That can''t be changed on a live campaign.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'finished' or new.status not in ('active', 'paused')
       or (new.status = 'active' and old.funded <= 0) then
      raise exception 'This campaign can''t be moved to %.', new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
