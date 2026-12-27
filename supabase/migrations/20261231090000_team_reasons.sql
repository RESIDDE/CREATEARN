-- When our team doesn't pay for a video, it gives a reason. It's saved in decline_reason (as a
-- business's reasons are), and the emails already carry that as "reason". New here: a creator whose
-- video was flagged also gets the team's final reason, and a payment taken back says how much.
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
  -- They were told when it was flagged. Write again only if our team gave a reason.
  if tg_op = 'UPDATE' and old.status = 'flagged' and new.status = 'rejected' and new.decline_reason is null then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'paid' and new.status = 'rejected' and old.pay > 0 then d := d || jsonb_build_object('took_back', old.pay); end if;
  k := case new.status when 'approved' then 'video_approved' when 'paid' then 'video_paid' when 'review' then 'video_review'
                       when 'declined' then 'video_declined' else 'video_not_paid' end;
  perform private.queue_email(cr.user_id, k, d);
  if new.status = 'review' then perform private.email_team(d || '{"why": "views"}'::jsonb); end if;
  return null;
exception when others then
  raise warning 'notify_submission: %', sqlerrm;
  return null;
end $$;
