-- 1. A business must say what's wrong when it declines a video: one or more specific reasons, or
--    its own words. Blank or one-word reasons are refused, so the creator always learns what to fix.
-- 2. Creators can save gigs to come back to. The list is private: only the creator (and the team)
--    can read it, so a business never sees who saved its gig.

alter table public.creator_private
  add column saved_gigs text[] not null default '{}'
  check (cardinality(saved_gigs) <= 200);

create or replace function public.decide_video(p_sub text, p_approve boolean, p_reason text, p_check jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  s public.submissions;
  c public.campaigns;
begin
  select * into s from public.submissions where id = p_sub for update;
  if s.id is null then raise exception 'That video no longer exists.' using errcode = 'P0001'; end if;
  select * into c from public.campaigns where id = s.campaign_id;
  if b is null or c.business_id <> b then raise exception 'That video isn''t on your campaign.' using errcode = '42501'; end if;
  if s.status <> 'awaiting' then raise exception 'This video has already been decided.' using errcode = 'P0001'; end if;
  if s.appealed_at is not null or s.submitted_at + interval '24 hours' <= now() then
    raise exception 'Your 24 hours are up, so our team is deciding on this video.' using errcode = 'P0001';
  end if;
  if p_approve then
    update public.submissions set status = 'approved', decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
  else
    if length(coalesce(trim(p_reason), '')) < 15 then
      raise exception 'Tell the creator what''s wrong, so they can fix it next time.' using errcode = 'P0001';
    end if;
    update public.submissions set status = 'declined', pay = 0, decline_reason = left(trim(p_reason), 1000),
           decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
  end if;
  return s;
end $$;
