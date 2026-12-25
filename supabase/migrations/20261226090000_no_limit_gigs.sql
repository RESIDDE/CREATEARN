-- A business chooses how creators share a gig's money:
--   share it out  each creator can earn up to the usual cap (settings.cap_pct, 20%). The default.
--   no limit      cap_pct = 100: one great video can earn everything
-- The app no longer offers a limit per video. Gigs that have one keep it.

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
    -- Share it out (the usual cap), or no limit: one creator can earn all of it.
    new.cap_pct := case when new.cap_pct >= 100 then 100 else s.cap_pct end;
    new.rate := least(1500, greatest(200, round(coalesce(new.rate, s.rate))));
    new.video_pct := least(greatest(coalesce(new.video_pct, 0), 0), s.cap_pct);
    if new.video_pct >= s.cap_pct or new.cap_pct >= 100 then new.video_pct := 0; end if; -- at the cap it adds nothing
    new.max_per_video := 0; -- new campaigns use video_pct
    new.past_hashtags := '{}';
    new.funded := 0; new.refunded := 0; new.refunded_fee := 0; new.spent := 0;
    new.status := 'draft';
    new.ended_by := null;
    new.created_at := now();
    if new.hashtag !~ '^#' then new.hashtag := '#' || new.hashtag; end if;
    return new;
  end if;
  -- "Share it out" can become "no limit" at any time, which only ever pays creators more. Going back
  -- would cut what someone may already be filming for, so that's only for a gig without money yet.
  if new.cap_pct is distinct from old.cap_pct then
    select * into s from public.settings where id = 1;
    if new.cap_pct = 100 then
      new.video_pct := 0; new.max_per_video := 0;
    elsif old.funded > 0 then
      raise exception 'Creators may already be filming for this gig, so you can''t bring back a limit.' using errcode = '42501';
    else
      new.cap_pct := s.cap_pct; new.video_pct := old.video_pct; new.max_per_video := old.max_per_video;
    end if;
  elsif new.max_per_video is distinct from old.max_per_video or new.video_pct is distinct from old.video_pct then
    raise exception 'That can''t be changed on a live campaign.' using errcode = '42501';
  end if;
  if new.funded is distinct from old.funded or new.refunded is distinct from old.refunded
     or new.refunded_fee is distinct from old.refunded_fee or new.spent is distinct from old.spent
     or new.fee is distinct from old.fee
     or new.business_id is distinct from old.business_id
     or new.id is distinct from old.id or new.ended_by is distinct from old.ended_by then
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

create or replace function public.settle_video(p_sub text, p_check jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare s public.submissions; c public.campaigns; v text; payable numeric; amount numeric; mine numeric; share numeric;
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
  -- With no limit per creator, one fake video could take the whole budget. So once a creator's total on
  -- the gig passes the usual cap, a person looks before it's paid. All their videos count together.
  select * into c from public.campaigns where id = s.campaign_id;
  if v = 'verified' and c.cap_pct >= 100 then
    select coalesce(sum(pay), 0) into mine from public.submissions
     where campaign_id = c.id and creator_id = s.creator_id and id <> s.id;
    select cap_pct into share from public.settings where id = 1;
    if mine + amount > c.funded * (1 - c.fee / 100) * share / 100 then
      v := 'review';
      p_check := jsonb_set(p_check, '{verdict}', '"review"')
        || jsonb_build_object('why', coalesce(p_check -> 'why', '[]'::jsonb)
             || jsonb_build_array(jsonb_build_array('info', 'A big payout on a gig with no limit, so our team checks it before it''s paid.')));
    end if;
  end if;
  update public.submissions
     set check_result = p_check,
         status = case when v = 'verified' then 'paid' else v end,
         pay = case when v = 'flagged' then 0 else amount end, -- kept aside while the team looks
         release_at = now()
   where id = s.id returning status into v;
  return v;
end $$;
