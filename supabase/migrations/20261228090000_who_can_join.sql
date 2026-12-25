-- Two choices a business can make about a gig, kept in campaigns.extra:
--   minFollowers  only creators with at least this many TikTok followers can send videos
--   maxVideos     the most videos one creator can send to it (declined ones count too)
-- Missing or 0 means anyone, and any number of videos.

-- The follower count the server read from TikTok (api/tiktok/me.js). Browsers can't read or write this
-- table, so nobody can type in their own. The count on the creator's row is only for showing.
alter table public.tiktok_links
  add column followers int,
  add column followers_at timestamptz;

create or replace function private.whole(v jsonb) returns int
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' then least(greatest(floor(v::numeric), 0), 1000000000)::int else 0 end
$$;

-- Null when TikTok hasn't been read in the last day. The app reads it just before a video is sent.
create or replace function private.followers_of(p_creator text) returns int
language sql stable security definer set search_path = '' as $$
  select l.followers from public.tiktok_links l join public.creators cr on cr.user_id = l.user_id
   where cr.id = p_creator and l.followers_at > now() - interval '1 day'
$$;

create or replace function private.guard_submission_joining() returns trigger
language plpgsql set search_path = '' as $$
declare x jsonb; need int; most int; has int; sent int;
begin
  if not private.from_app() or private.is_admin() then return new; end if;
  select extra into x from public.campaigns where id = new.campaign_id;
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
create trigger guard_submission_joining before insert on public.submissions
for each row execute function private.guard_submission_joining();

-- Once a gig has money, creators may already be filming: both can only become easier.
create or replace function private.guard_campaign_joining() returns trigger
language plpgsql set search_path = '' as $$
declare was int; now_ int;
begin
  if not private.from_app() or private.admin_can('campaigns') or old.funded <= 0 then return new; end if;
  if private.whole(new.extra -> 'minFollowers') > private.whole(old.extra -> 'minFollowers') then
    raise exception 'Creators may already be filming, so you can lower the followers needed but not raise them.' using errcode = '42501';
  end if;
  was := private.whole(old.extra -> 'maxVideos');
  now_ := private.whole(new.extra -> 'maxVideos');
  if now_ > 0 and (was = 0 or now_ < was) then
    raise exception 'Creators may already be filming, so you can allow more videos each but not fewer.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_campaign_joining before update on public.campaigns
for each row when (old.extra is distinct from new.extra) execute function private.guard_campaign_joining();

revoke all on function private.whole, private.followers_of, private.guard_submission_joining, private.guard_campaign_joining from public;
grant execute on function private.whole, private.followers_of to authenticated, service_role;
