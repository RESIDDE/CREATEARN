-- TikTok API for Business: the creator's tokens, kept on the server so Createarn can re-read a
-- video's insights (views by country, watch time, where views came from) days after it was sent.
-- Only the service role (the Vercel functions in api/tiktok) can touch this table.
create table public.tiktok_tokens (
  open_id text primary key,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  scope text,
  updated_at timestamptz not null default now()
);
alter table public.tiktok_tokens enable row level security;
revoke all on public.tiktok_tokens from anon, authenticated;
grant all on public.tiktok_tokens to service_role;

-- When the video's numbers were last read from TikTok by the server. Null means the numbers came
-- from the creator's browser and can't be trusted on their own.
alter table public.submissions add column stats_checked_at timestamptz;

create or replace function private.guard_submission_numbers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'INSERT' then
      new.stats_checked_at := null;
    else
      -- Nobody in the app can say the numbers came from TikTok, or change numbers that did.
      new.stats_checked_at := old.stats_checked_at;
      if old.stats_checked_at is not null then new.stats := old.stats; end if;
    end if;
  end if;
  return new;
end $$;
create trigger guard_submission_numbers before insert or update on public.submissions
for each row execute function private.guard_submission_numbers();

-- Approving can never pay for more views than TikTok counted, when the server has read them.
create or replace function public.decide_video(p_sub text, p_approve boolean, p_reason text, p_check jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  s public.submissions;
  c public.campaigns;
  v text;
  restricted boolean;
  payable numeric;
begin
  select * into s from public.submissions where id = p_sub for update;
  if s.id is null then raise exception 'That video no longer exists.' using errcode = 'P0001'; end if;
  select * into c from public.campaigns where id = s.campaign_id for update;
  if b is null or c.business_id <> b then raise exception 'That video isn''t on your campaign.' using errcode = '42501'; end if;
  if s.status <> 'awaiting' or s.submitted_at + interval '7 days' <= now() then
    raise exception 'This video has already been decided.' using errcode = 'P0001';
  end if;
  if not p_approve then
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'Pick a reason, so the creator knows what went wrong.' using errcode = 'P0001';
    end if;
    update public.submissions set status = 'declined', pay = 0, decline_reason = trim(p_reason),
           decided_by = 'business', decided_at = now()
     where id = s.id returning * into s;
    return s;
  end if;
  v := coalesce(p_check ->> 'verdict', 'review');
  if v not in ('verified', 'review', 'flagged') then v := 'review'; end if;
  select coalesce(standing = 'restricted', false) into restricted from public.creator_private where creator_id = s.creator_id;
  if v = 'verified' and coalesce(restricted, false) then
    v := 'review';
    p_check := jsonb_set(p_check, '{verdict}', '"review"')
      || jsonb_build_object('why', coalesce(p_check -> 'why', '[]'::jsonb) || '[["warn", "This account is under review, so every video is checked by hand."]]'::jsonb);
  end if;
  payable := (p_check ->> 'payableViews')::numeric;
  if s.stats_checked_at is not null then
    payable := least(payable, coalesce((s.stats ->> 'views')::numeric, 0));
  end if;
  update public.submissions
     set check_result = p_check,
         status = case when v = 'verified' then 'paid' else v end,
         pay = case when v = 'verified' then private.pay_for(c.id, s.creator_id, payable, s.id) else 0 end,
         release_at = now() + interval '7 days',
         decided_by = 'business', decided_at = now()
   where id = s.id returning * into s;
  return s;
end $$;
