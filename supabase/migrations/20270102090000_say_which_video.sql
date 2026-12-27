-- The emails about a video TikTok doesn't show any more say which video it is. A creator can send many
-- for one gig, so the gig's name isn't enough.
create function private.which_video(s public.submissions) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('caption', left(s.caption, 300), 'url', s.url, 'sent', s.submitted_at);
$$;
revoke all on function private.which_video from public, anon, authenticated;

create or replace function private.notify_missing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_email((select user_id from public.creators where id = new.creator_id), 'video_missing',
    jsonb_build_object('campaign', (select title from public.campaigns where id = new.campaign_id)) || private.which_video(new));
  return null;
exception when others then
  raise warning 'notify_missing: %', sqlerrm;
  return null;
end $$;

-- As before, plus which video it is when it's missing.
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
  perform private.queue_email(cr.user_id, k, case when k = 'video_review' and new.missing_at is not null then d || private.which_video(new) else d end);
  if new.status = 'review' then perform private.email_team(d || '{"why": "views"}'::jsonb); end if;
  return null;
exception when others then
  raise warning 'notify_submission: %', sqlerrm;
  return null;
end $$;
