-- Gigs now ask how long the product must be in the video (extra.advert) and where (extra.advertStart),
-- not how long the whole video is. Changing either changes what creators must make, so it counts as a
-- change to the brief: it protects creators who already filmed (private.brief_just_changed).
create or replace function private.brief_fields() returns text[]
language sql immutable set search_path = '' as $$
  select array['title', 'brief', 'points', 'hashtag', 'hashtags', 'tagHandles', 'collab', 'length', 'advert', 'advertStart',
               'assets', 'address', 'links', 'whatsapp']
$$;
