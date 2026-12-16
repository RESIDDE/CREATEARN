-- A gig can be limited to some states: only creators in those states can send videos to it.
-- Only TikTok videos for now. When Instagram or X launches, change the list here and PLATFORMS in src/lib/social.js.
alter table public.campaigns alter column platforms set default '{TikTok}';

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
  if position(lower(c.hashtag) in lower(new.caption)) = 0 then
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
