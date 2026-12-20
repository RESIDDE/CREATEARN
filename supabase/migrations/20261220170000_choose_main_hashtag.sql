-- A business chooses its main hashtag and can change it, even on a live campaign. Creators may
-- already have posted with the old one, so every past main hashtag is kept in past_hashtags and a
-- video whose caption has any of them can still be sent.

alter table public.campaigns add column past_hashtags text[] not null default '{}';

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
    new.past_hashtags := '{}';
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
  -- be filming for it, so it can only go up, and the apps stay as they were.
  if new.rate is distinct from old.rate then
    if new.rate < 200 or new.rate > 1500 or new.rate <> round(new.rate) then
      raise exception 'The pay rate must be between ₦200 and ₦1,500.' using errcode = '42501';
    end if;
    if old.funded > 0 and new.rate < old.rate then
      raise exception 'Creators are already filming for this rate, so it can only go up.' using errcode = '42501';
    end if;
  end if;
  if old.funded > 0 and new.platforms is distinct from old.platforms then
    raise exception 'The apps can''t change once creators can see the gig.' using errcode = '42501';
  end if;
  -- The business can change its main hashtag. Creators may already have posted with the old one,
  -- so it's kept: videos with any past main hashtag can still be sent. Only this trigger writes the list.
  if new.hashtag !~ '^#' then new.hashtag := '#' || new.hashtag; end if;
  new.past_hashtags := old.past_hashtags;
  if lower(new.hashtag) is distinct from lower(old.hashtag) and old.funded > 0
     and not (lower(old.hashtag) = any (select lower(t) from unnest(old.past_hashtags) t)) then
    new.past_hashtags := array_append(old.past_hashtags, old.hashtag);
  end if;
  if new.status is distinct from old.status then
    if old.status = 'finished' or new.status not in ('active', 'paused')
       or (new.status = 'active' and old.funded <= 0) then
      raise exception 'This campaign can''t be moved to %.', new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;


create or replace function private.guard_submission() returns trigger
language plpgsql set search_path = '' as $$
declare c public.campaigns;
begin
  if not private.from_app() or private.is_admin() then
    return new;
  end if;
  select * into c from public.campaigns where id = new.campaign_id;
  if c.id is null or c.status <> 'active'
     or exists (select 1 from public.businesses b where b.id = c.business_id and b.suspended) then
    raise exception 'This campaign is not taking videos right now' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.creators where id = new.creator_id and suspended) then
    raise exception 'This account is suspended.' using errcode = '42501';
  end if;
  if coalesce(new.platform, '') <> 'TikTok' then
    raise exception 'Only TikTok videos for now. Instagram and X are coming soon.' using errcode = 'P0001';
  end if;
  -- The business picks which states see its gig; none picked means all of Nigeria.
  if jsonb_typeof(c.extra -> 'states') = 'array' and jsonb_array_length(c.extra -> 'states') > 0
     and not exists (select 1 from public.creators cr where cr.id = new.creator_id and (c.extra -> 'states') ? cr.state) then
    raise exception 'This gig is only for creators in %',
      (select string_agg(s, ', ') from jsonb_array_elements_text(c.extra -> 'states') s) using errcode = 'P0001';
  end if;
  if new.platform is not null and not (new.platform = any (c.platforms)) then
    raise exception 'This gig only takes % videos', array_to_string(c.platforms, ' or ') using errcode = 'P0001';
  end if;
  if position(lower(c.hashtag) in lower(new.caption)) = 0
     and not exists (select 1 from unnest(c.past_hashtags) t where position(lower(t) in lower(new.caption)) > 0) then
    raise exception 'Add % to the caption so we know the video is for this campaign', c.hashtag using errcode = 'P0001';
  end if;
  new.status := 'awaiting';
  new.pay := 0;
  new.check_result := null;
  new.release_at := null;
  new.decided_by := null;
  new.decided_at := null;
  new.decline_reason := null;
  new.submitted_at := now();
  new.ads_ok := new.ads_ok and c.ad_rights;
  return new;
end $$;
