-- A business can edit its campaign. The brief, brand kit, states, dates and extra hashtags can
-- change at any time. Once the campaign has money, creators may already be filming, so the pay
-- rate can only go up, and the main hashtag and the apps stay as they were. Money, the fee, the
-- creator cap and the per-video limit still can't be changed by the business.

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
     or new.business_id is distinct from old.business_id
     or new.id is distinct from old.id or new.ended_by is distinct from old.ended_by
     or new.max_per_video is distinct from old.max_per_video
     or new.video_pct is distinct from old.video_pct then
    raise exception 'That can''t be changed on a live campaign.' using errcode = '42501';
  end if;
  -- The pay rate stays between ₦200 and ₦1,500. Once the campaign has money, creators may already
  -- be filming for it, so it can only go up; the main hashtag and the apps stay as they were.
  if new.rate is distinct from old.rate then
    if new.rate < 200 or new.rate > 1500 or new.rate <> round(new.rate) then
      raise exception 'The pay rate must be between ₦200 and ₦1,500.' using errcode = '42501';
    end if;
    if old.funded > 0 and new.rate < old.rate then
      raise exception 'Creators are already filming for this rate, so it can only go up.' using errcode = '42501';
    end if;
  end if;
  if old.funded > 0 and (new.hashtag is distinct from old.hashtag or new.platforms is distinct from old.platforms) then
    raise exception 'The main hashtag and apps can''t change once creators can see the gig.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'finished' or new.status not in ('active', 'paused')
       or (new.status = 'active' and old.funded <= 0) then
      raise exception 'This campaign can''t be moved to %.', new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
