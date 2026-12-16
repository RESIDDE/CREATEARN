-- Email notifications. When something happens to a video, a campaign or a withdrawal, a row goes in
-- email_outbox; the send-emails edge function turns waiting rows into emails through Resend.
-- Queueing never fails the change that caused it: no email problem can block a payment or approval.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  attempts int not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  error text
);
create index on public.email_outbox (created_at) where sent_at is null;
create index on public.email_outbox (user_id);
-- Server only: no policies, and no access for the app's roles.
alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;
grant all on public.email_outbox to service_role;

-- Emails only go to the address the person logs in with, never to one typed elsewhere in the app.
-- Accounts made by TikTok log-in have a made-up address, so they're skipped, as are test accounts.
create or replace function private.queue_email(p_user uuid, p_kind text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.email_outbox (user_id, kind, data)
  select u.id, p_kind, p_data from auth.users u
   where u.id = p_user and u.email_confirmed_at is not null
     and u.email not like '%@tiktok.createarn.com' and u.email not like '%.test';
exception when others then
  raise warning 'queue_email %: %', p_kind, sqlerrm;
end $$;

-- A video was sent in, approved, declined or reviewed.
create or replace function private.notify_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.campaigns; b public.businesses; cr public.creators; d jsonb; k text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  select * into c from public.campaigns where id = new.campaign_id;
  select * into b from public.businesses where id = c.business_id;
  select * into cr from public.creators where id = new.creator_id;
  d := jsonb_build_object('campaign', c.title, 'business', b.name, 'creator', cr.name,
                          'pay', new.pay, 'reason', new.decline_reason, 'release_at', new.release_at);
  if new.status = 'awaiting' then
    if tg_op = 'INSERT' then perform private.queue_email(b.user_id, 'video_waiting', d); end if;
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status = 'flagged' and new.status = 'rejected' then return null; end if; -- already told
  k := case new.status when 'paid' then 'video_paid' when 'review' then 'video_review'
                       when 'declined' then 'video_declined' else 'video_not_paid' end;
  perform private.queue_email(cr.user_id, k, d);
  return null;
exception when others then
  raise warning 'notify_submission: %', sqlerrm;
  return null;
end $$;
create trigger notify_submission after insert or update of status on public.submissions
for each row execute function private.notify_submission();

-- Money went into a campaign.
create or replace function private.notify_funding() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.campaigns;
begin
  select * into c from public.campaigns where id = new.campaign_id;
  perform private.queue_email((select user_id from public.businesses where id = c.business_id), 'campaign_funded',
    jsonb_build_object('campaign', c.title, 'amount', new.amount, 'reference', new.reference));
  return null;
exception when others then
  raise warning 'notify_funding: %', sqlerrm;
  return null;
end $$;
create trigger notify_funding after insert on public.fundings
for each row execute function private.notify_funding();

-- A campaign finished.
create or replace function private.notify_campaign() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_email((select user_id from public.businesses where id = new.business_id), 'campaign_finished',
    jsonb_build_object('campaign', new.title, 'spent', new.spent, 'used_up', new.ended_by is null));
  return null;
exception when others then
  raise warning 'notify_campaign: %', sqlerrm;
  return null;
end $$;
create trigger notify_campaign after update of status on public.campaigns
for each row when (new.status = 'finished' and old.status is distinct from 'finished')
execute function private.notify_campaign();

-- A creator withdrew, or a withdrawal failed.
create or replace function private.notify_withdrawal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  if tg_op = 'UPDATE' and new.status is null then return null; end if;
  perform private.queue_email((select user_id from public.creators where id = new.creator_id),
    case when new.status = 'failed' then 'withdrawal_failed' else 'withdrawal' end,
    jsonb_build_object('amount', new.amount, 'reference', new.reference));
  return null;
exception when others then
  raise warning 'notify_withdrawal: %', sqlerrm;
  return null;
end $$;
create trigger notify_withdrawal after insert or update of status on public.withdrawals
for each row execute function private.notify_withdrawal();

-- Wake the function. It takes no instructions from the caller: it only sends what is waiting here.
create or replace function private.wake_emails() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://xnflmjovcxfdlfnbnfix.supabase.co/functions/v1/send-emails', body := '{}'::jsonb);
  return null;
exception when others then
  raise warning 'wake_emails: %', sqlerrm;
  return null;
end $$;
create trigger wake_emails after insert on public.email_outbox
for each statement execute function private.wake_emails();

revoke execute on function private.queue_email(uuid, text, jsonb), private.notify_submission(), private.notify_funding(),
  private.notify_campaign(), private.notify_withdrawal(), private.wake_emails() from public, anon, authenticated;

-- Hand waiting emails to the function, each to one caller at a time. Up to 5 tries, within a day.
create or replace function public.claim_emails(p_limit int default 20)
returns table (id uuid, kind text, data jsonb, email text)
language sql security definer set search_path = '' as $$
  with picked as (
    select o.id from public.email_outbox o
     where o.sent_at is null and o.attempts < 5 and o.created_at > now() - interval '1 day'
       and (o.claimed_at is null or o.claimed_at < now() - interval '2 minutes')
     order by o.created_at limit least(p_limit, 50) for update skip locked
  ), claimed as (
    update public.email_outbox o set attempts = o.attempts + 1, claimed_at = now()
      from picked where o.id = picked.id returning o.id, o.kind, o.data, o.user_id
  )
  select c.id, c.kind, c.data, u.email::text from claimed c join auth.users u on u.id = c.user_id
$$;
revoke execute on function public.claim_emails(int) from public, anon, authenticated;
grant execute on function public.claim_emails(int) to service_role;

-- Try again every 5 minutes if anything is still waiting, and clear out old rows daily.
select cron.schedule('retry-emails', '*/5 * * * *', $$
  select net.http_post(url := 'https://xnflmjovcxfdlfnbnfix.supabase.co/functions/v1/send-emails', body := '{}'::jsonb)
   where exists (select 1 from public.email_outbox where sent_at is null and attempts < 5 and created_at > now() - interval '1 day')
$$);
select cron.schedule('clear-old-emails', '17 3 * * *', $$delete from public.email_outbox where created_at < now() - interval '30 days'$$);
