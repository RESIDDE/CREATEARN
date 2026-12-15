-- Createarn: everything the app keeps, with who may see and change what.
--
-- Money rules that a user could abuse from the browser (funding a campaign from a wallet, paying an
-- approved video, withdrawing) run in SECURITY DEFINER functions below. Payments themselves are still
-- simulated (no Paystack yet), so references come from the app.
--
-- Admin powers need a session signed in by an email link or code (not a password): with email
-- confirmation off, anyone could sign up with an admin's address and a password, so a password
-- session never counts as admin.

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create extension if not exists pgcrypto;

create or replace function private.new_id(prefix text) returns text
language sql volatile set search_path = '' as $$
  select prefix || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
$$;

/* ------------------------------------------------------------------ tables */

create table public.settings (
  id int primary key default 1 check (id = 1),
  rate numeric not null default 200,        -- ₦ per 1,000 views on new campaigns
  fee numeric not null default 20,          -- Createarn's % of each budget
  cap_pct numeric not null default 20,      -- most of a pool one creator can earn, %
  tiktok_rate numeric not null default 40,  -- comparison only
  updated_at timestamptz not null default now()
);
insert into public.settings default values;

create table public.team_members (
  id text primary key default private.new_id('m'),
  user_id uuid unique references auth.users (id) on delete set null,
  name text not null default '',
  email text not null unique check (email = lower(email)),
  role text not null check (role in ('owner', 'finance', 'reviewer', 'support')),
  status text not null default 'invited' check (status in ('invited', 'active')),
  added_at timestamptz not null default now()
);

create table public.businesses (
  id text primary key default private.new_id('b'),
  user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  area text not null default '',
  category text,
  suspended boolean not null default false,
  suspend_reason text not null default '',
  created_at timestamptz not null default now(),
  extra jsonb not null default '{}'
);

-- Only the business itself and the admin team see these.
create table public.business_private (
  business_id text primary key references public.businesses (id) on delete cascade,
  email text,
  phone text
);

create table public.creators (
  id text primary key default private.new_id('cr'),
  user_id uuid unique references auth.users (id) on delete set null,
  name text not null default '',
  city text,
  state text,
  accounts jsonb not null default '{}',       -- { "TikTok": "@handle", "Instagram": "@handle" }
  tiktok jsonb,                               -- profile and stats from TikTok's API
  tiktok_history jsonb not null default '[]', -- follower counts over time, for the account check
  suspended boolean not null default false,
  suspend_reason text not null default '',
  created_at timestamptz not null default now(),
  extra jsonb not null default '{}'
);

-- Only the creator and the admin team see these. Standing and moderation are set by admins only.
create table public.creator_private (
  creator_id text primary key references public.creators (id) on delete cascade,
  email text,
  phone text,
  bank jsonb,                                 -- { bank, accountNumber, accountName }
  standing text check (standing in ('flagged', 'restricted')),
  moderation jsonb not null default '[]',
  risk_cleared_at timestamptz,
  risk_cleared_score numeric
);

create table public.campaigns (
  id text primary key default private.new_id('c'),
  business_id text not null references public.businesses (id) on delete cascade,
  title text not null,
  brief text not null default '',
  materials text not null default '',
  hashtag text not null,
  platforms text[] not null default '{TikTok,Instagram}',
  category text,
  rate numeric not null check (rate > 0),
  fee numeric not null check (fee >= 0 and fee < 100),
  cap_pct numeric not null check (cap_pct > 0 and cap_pct <= 100),
  max_per_video numeric not null default 0 check (max_per_video >= 0), -- 0: no limit
  ad_rights boolean not null default false,
  funded numeric not null default 0 check (funded >= 0),
  refunded numeric not null default 0,
  refunded_fee numeric not null default 0,
  spent numeric not null default 0,           -- sum of pay on its videos, kept by a trigger
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'finished')),
  ended_by text,
  created_at timestamptz not null default now(),
  extra jsonb not null default '{}'           -- brand kit: points, tagHandles, address, assets, endDate…
);
create index on public.campaigns (business_id);
create index on public.campaigns (status);

create table public.submissions (
  id text primary key default private.new_id('s'),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  platform text,
  post_id text,
  url text,
  caption text not null default '',
  stats jsonb not null default '{}',
  check_result jsonb,                         -- the view check, once approved
  submitted_at timestamptz not null default now(),
  pay numeric not null default 0 check (pay >= 0),
  status text not null default 'awaiting'
    check (status in ('awaiting', 'declined', 'paid', 'review', 'flagged', 'rejected')),
  release_at timestamptz,
  ads_ok boolean not null default false,
  decided_by text,
  decided_at timestamptz,
  decline_reason text,
  extra jsonb not null default '{}'
);
create index on public.submissions (campaign_id);
create index on public.submissions (creator_id);
-- A video can only be submitted once, by anyone.
create unique index submissions_post_once on public.submissions (post_id) where post_id is not null;
create unique index submissions_url_once on public.submissions (url) where url is not null;

-- Money moved into a campaign (by Paystack or from the business wallet).
create table public.fundings (
  id text primary key default private.new_id('f'),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  amount numeric not null check (amount > 0),
  at timestamptz not null default now(),
  reference text,
  source text check (source in ('paystack', 'wallet'))
);
create index on public.fundings (campaign_id);

-- Money into a business wallet: Paystack top-ups (kind null), refunds and admin adjustments.
create table public.topups (
  id text primary key default private.new_id('t'),
  business_id text not null references public.businesses (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  amount numeric not null,
  fee numeric,
  at timestamptz not null default now(),
  reference text,
  kind text check (kind in ('refund', 'adjust')),
  note text,
  check (kind is not null or amount > 0)
);
create index on public.topups (business_id);

create table public.withdrawals (
  id text primary key default private.new_id('w'),
  creator_id text not null references public.creators (id) on delete cascade,
  amount numeric not null check (amount > 0),
  at timestamptz not null default now(),
  reference text,
  status text check (status in ('failed'))
);
create index on public.withdrawals (creator_id);

create table public.audit_log (
  id text primary key default private.new_id('a'),
  at timestamptz not null default now(),
  by_member text,
  by_name text,
  role text,
  action text not null,
  target jsonb,
  detail text,
  amount numeric
);
create index on public.audit_log (at desc);

/* ------------------------------------------------------------------ who is asking */

create or replace function private.email_session() returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) e
    where e ->> 'method' in ('otp', 'magiclink')
  )
$$;

-- The caller's admin role, if signed in with an email link or code and on the active team.
create or replace function private.admin_role() returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.team_members m
  where m.user_id = auth.uid() and m.status = 'active' and private.email_session()
    and m.email = lower(auth.jwt() ->> 'email')
$$;

create or replace function private.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select private.admin_role() is not null
$$;

create or replace function private.admin_can(perm text) returns boolean
language sql stable set search_path = '' as $$
  select case private.admin_role()
    when 'owner' then true
    when 'finance' then perm in ('money', 'campaigns')
    when 'reviewer' then perm = 'videos'
    when 'support' then perm = 'accounts'
    else false
  end
$$;

create or replace function private.my_business() returns text
language sql stable security definer set search_path = '' as $$
  select id from public.businesses where user_id = auth.uid()
$$;

create or replace function private.my_creator() returns text
language sql stable security definer set search_path = '' as $$
  select id from public.creators where user_id = auth.uid()
$$;

-- True when a request comes straight from the app (not from one of the functions below).
create or replace function private.from_app() returns boolean
language sql stable set search_path = '' as $$
  select current_user in ('anon', 'authenticated')
$$;

/* ------------------------------------------------------------------ new accounts */

-- Sign-up passes { role, name, area, category | state } as user metadata; the account row is
-- made here, in the same transaction as the user.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  nid text;
begin
  if m ->> 'role' = 'business' then
    nid := private.new_id('b');
    insert into public.businesses (id, user_id, name, area, category)
    values (nid, new.id, coalesce(nullif(trim(m ->> 'name'), ''), 'My business'), coalesce(trim(m ->> 'area'), ''), nullif(m ->> 'category', ''));
    insert into public.business_private (business_id, email) values (nid, lower(new.email));
  elsif m ->> 'role' = 'creator' then
    nid := private.new_id('cr');
    insert into public.creators (id, user_id, name, state)
    values (nid, new.id, coalesce(trim(m ->> 'name'), ''), nullif(m ->> 'state', ''));
    insert into public.creator_private (creator_id, email) values (nid, lower(new.email));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

/* ------------------------------------------------------------------ guards on direct writes */

create or replace function private.guard_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() and not private.admin_can('accounts') then
    if new.suspended is distinct from old.suspended or new.suspend_reason is distinct from old.suspend_reason
       or new.user_id is distinct from old.user_id or new.id is distinct from old.id then
      raise exception 'Only the Createarn team can change that.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_business before update on public.businesses for each row execute function private.guard_account();
create trigger guard_creator before update on public.creators for each row execute function private.guard_account();

create or replace function private.guard_creator_private() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() and not private.admin_can('accounts') then
    if tg_op = 'INSERT' then
      if new.standing is not null or new.moderation <> '[]'::jsonb or new.risk_cleared_at is not null then
        raise exception 'Only the Createarn team can change that.' using errcode = '42501';
      end if;
    elsif new.standing is distinct from old.standing or new.moderation is distinct from old.moderation
       or new.risk_cleared_at is distinct from old.risk_cleared_at or new.risk_cleared_score is distinct from old.risk_cleared_score
       or new.creator_id is distinct from old.creator_id then
      raise exception 'Only the Createarn team can change that.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_creator_private before insert or update on public.creator_private
for each row execute function private.guard_creator_private();

-- A business makes campaigns as drafts at the platform's fee and cap; money only moves through fund_campaign.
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
     or new.rate is distinct from old.rate or new.business_id is distinct from old.business_id
     or new.id is distinct from old.id or new.ended_by is distinct from old.ended_by
     or new.max_per_video is distinct from old.max_per_video then
    raise exception 'That can''t be changed on a live campaign.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'finished' or new.status not in ('active', 'paused')
       or (new.status = 'active' and old.funded <= 0) then
      raise exception 'This campaign can''t be moved to %.', new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_campaign before insert or update on public.campaigns
for each row execute function private.guard_campaign();

-- A creator submits a video: it always starts unpaid, waiting for the business.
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
create trigger guard_submission before insert on public.submissions
for each row execute function private.guard_submission();

-- Keep campaigns.spent in step with the pay on its videos, and close a campaign whose pool is used up.
create or replace function private.sync_spent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cid text;
begin
  foreach cid in array array_remove(array[
    case when tg_op <> 'INSERT' then old.campaign_id end,
    case when tg_op <> 'DELETE' then new.campaign_id end
  ], null) loop
    update public.campaigns c
       set spent = coalesce((select sum(pay) from public.submissions s where s.campaign_id = c.id), 0)
     where c.id = cid;
    update public.campaigns c
       set status = 'finished'
     where c.id = cid and c.status = 'active'
       and c.funded * (1 - c.fee / 100) - c.spent - c.refunded < 1 and c.funded > 0;
  end loop;
  return null;
end $$;
create trigger sync_spent after insert or update of pay, campaign_id or delete on public.submissions
for each row execute function private.sync_spent();

-- There must always be an active Owner.
create or replace function private.keep_an_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.team_members where role = 'owner') then
    raise exception 'There must always be at least one Owner.' using errcode = 'P0001';
  end if;
  return null;
end $$;
create constraint trigger keep_an_owner after update or delete on public.team_members
deferrable initially deferred for each row execute function private.keep_an_owner();

/* ------------------------------------------------------------------ money (server-side) */

create or replace function private.wallet_balance(p_business text) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(amount) from public.topups where business_id = p_business), 0)
       - coalesce((select sum(f.amount) from public.fundings f join public.campaigns c on c.id = f.campaign_id
                   where c.business_id = p_business and f.source = 'wallet'), 0)
$$;

-- What a creator gets for an approved video: the views at the campaign's rate, limited by what's
-- left in the pool, the creator's share cap and the campaign's limit per video.
create or replace function private.pay_for(p_campaign text, p_creator text, p_views numeric, p_exclude text)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare
  c public.campaigns;
  pool numeric; spent numeric; mine numeric; due numeric;
begin
  select * into c from public.campaigns where id = p_campaign;
  pool := c.funded * (1 - c.fee / 100);
  select coalesce(sum(pay), 0) into spent from public.submissions where campaign_id = c.id and id <> p_exclude;
  select coalesce(sum(pay), 0) into mine from public.submissions where campaign_id = c.id and creator_id = p_creator and id <> p_exclude;
  due := greatest(coalesce(p_views, 0), 0) / 1000 * c.rate;
  return greatest(0, least(
    due,
    greatest(0, pool - spent - c.refunded),
    greatest(0, pool * c.cap_pct / 100 - mine),
    case when c.max_per_video > 0 then c.max_per_video else due end
  ));
end $$;

create or replace function public.top_up_wallet(p_amount numeric, p_reference text)
returns text language plpgsql security definer set search_path = '' as $$
declare b text := private.my_business(); nid text := private.new_id('t');
begin
  if b is null then raise exception 'Log in as a business first.' using errcode = '42501'; end if;
  if exists (select 1 from public.businesses where id = b and suspended) then raise exception 'This account is suspended.' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 100 then raise exception 'Amount too small' using errcode = 'P0001'; end if;
  insert into public.topups (id, business_id, amount, reference) values (nid, b, round(p_amount), p_reference);
  return nid;
end $$;

create or replace function public.fund_campaign(p_campaign text, p_amount numeric, p_source text, p_reference text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  c public.campaigns;
  nid text := private.new_id('f');
  bal numeric;
begin
  if b is null then raise exception 'Log in as a business first.' using errcode = '42501'; end if;
  perform 1 from public.businesses where id = b for update; -- one wallet move at a time
  select * into c from public.campaigns where id = p_campaign for update;
  if c.id is null or c.business_id <> b then raise exception 'That campaign isn''t yours.' using errcode = '42501'; end if;
  if c.status = 'finished' then raise exception 'This campaign has ended.' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount < 100 then raise exception 'Amount too small' using errcode = 'P0001'; end if;
  if p_source not in ('paystack', 'wallet') then raise exception 'Unknown payment source' using errcode = 'P0001'; end if;
  if p_source = 'wallet' then
    bal := private.wallet_balance(b);
    if p_amount > bal then
      raise exception 'Your wallet has ₦%. Fund it first.', to_char(floor(bal), 'FM999,999,999,990') using errcode = 'P0001';
    end if;
  end if;
  insert into public.fundings (id, campaign_id, amount, reference, source) values (nid, c.id, round(p_amount), p_reference, p_source);
  update public.campaigns
     set funded = funded + round(p_amount), status = case when status = 'paused' then 'paused' else 'active' end
   where id = c.id;
  return nid;
end $$;

-- The business approves or declines a video on its campaign. `p_check` is the view check the app ran;
-- the pay is worked out here, so it can never be more than the campaign has left.
create or replace function public.decide_video(p_sub text, p_approve boolean, p_reason text, p_check jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  s public.submissions;
  c public.campaigns;
  v text;
  restricted boolean;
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
  update public.submissions
     set check_result = p_check,
         status = case when v = 'verified' then 'paid' else v end,
         pay = case when v = 'verified' then private.pay_for(c.id, s.creator_id, (p_check ->> 'payableViews')::numeric, s.id) else 0 end,
         release_at = now() + interval '7 days',
         decided_by = 'business', decided_at = now()
   where id = s.id returning * into s;
  return s;
end $$;

-- Everything the creator can take out now: paid videos past their 7-day hold, less earlier withdrawals.
create or replace function public.withdraw(p_reference text)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  cr text := private.my_creator();
  p public.creator_private;
  amt numeric;
begin
  if cr is null then raise exception 'Log in as a creator first.' using errcode = '42501'; end if;
  perform 1 from public.creators where id = cr for update;
  if exists (select 1 from public.creators where id = cr and suspended) then raise exception 'This account is suspended.' using errcode = '42501'; end if;
  select * into p from public.creator_private where creator_id = cr;
  if p.standing = 'restricted' then
    raise exception 'Withdrawals are paused while we review your account. We''ll email you when it''s done.' using errcode = 'P0001';
  end if;
  if p.bank is null then raise exception 'Add your bank account first' using errcode = 'P0001'; end if;
  amt := floor(
      coalesce((select sum(pay) from public.submissions where creator_id = cr and status = 'paid' and release_at <= now()), 0)
    - coalesce((select sum(amount) from public.withdrawals where creator_id = cr and status is distinct from 'failed'), 0));
  if amt < 100 then raise exception 'Minimum withdrawal is ₦100' using errcode = 'P0001'; end if;
  insert into public.withdrawals (id, creator_id, amount, reference) values (private.new_id('w'), cr, amt, p_reference);
  return amt;
end $$;

-- After signing in with an email link or code, an invited team member joins the admin team.
create or replace function public.claim_admin()
returns public.team_members language plpgsql security definer set search_path = '' as $$
declare m public.team_members;
begin
  if not private.email_session() then
    raise exception 'Sign in with the link we email you.' using errcode = '42501';
  end if;
  update public.team_members
     set user_id = auth.uid(), status = 'active'
   where email = lower(auth.jwt() ->> 'email') and (user_id is null or user_id = auth.uid())
  returning * into m;
  if m.id is null then
    raise exception 'This email isn''t on the Createarn team. Ask an Owner to invite you.' using errcode = '42501';
  end if;
  return m;
end $$;

revoke all on function public.top_up_wallet, public.fund_campaign, public.decide_video, public.withdraw, public.claim_admin from public, anon;
grant execute on function public.top_up_wallet, public.fund_campaign, public.decide_video, public.withdraw, public.claim_admin to authenticated;

/* ------------------------------------------------------------------ row level security */

alter table public.settings enable row level security;
alter table public.team_members enable row level security;
alter table public.businesses enable row level security;
alter table public.business_private enable row level security;
alter table public.creators enable row level security;
alter table public.creator_private enable row level security;
alter table public.campaigns enable row level security;
alter table public.submissions enable row level security;
alter table public.fundings enable row level security;
alter table public.topups enable row level security;
alter table public.withdrawals enable row level security;
alter table public.audit_log enable row level security;

create policy "anyone reads settings" on public.settings for select to anon, authenticated using (true);
create policy "admins change settings" on public.settings for update to authenticated
  using (private.admin_can('settings')) with check (private.admin_can('settings'));

create policy "admins and self read team" on public.team_members for select to authenticated
  using (private.is_admin() or user_id = (select auth.uid()));
create policy "owners add team" on public.team_members for insert to authenticated with check (private.admin_can('team'));
create policy "owners change team" on public.team_members for update to authenticated
  using (private.admin_can('team')) with check (private.admin_can('team'));
create policy "owners remove team" on public.team_members for delete to authenticated using (private.admin_can('team'));

create policy "anyone reads businesses" on public.businesses for select to anon, authenticated using (true);
create policy "owner or admin updates business" on public.businesses for update to authenticated
  using (user_id = (select auth.uid()) or private.admin_can('accounts'))
  with check (user_id = (select auth.uid()) or private.admin_can('accounts'));

create policy "owner or admin reads business contact" on public.business_private for select to authenticated
  using (business_id = private.my_business() or private.is_admin());
create policy "owner updates business contact" on public.business_private for update to authenticated
  using (business_id = private.my_business()) with check (business_id = private.my_business());

create policy "signed-in users read creators" on public.creators for select to authenticated using (true);
create policy "self or admin updates creator" on public.creators for update to authenticated
  using (user_id = (select auth.uid()) or private.admin_can('accounts'))
  with check (user_id = (select auth.uid()) or private.admin_can('accounts'));

create policy "self or admin reads creator private" on public.creator_private for select to authenticated
  using (creator_id = private.my_creator() or private.is_admin());
create policy "self or admin updates creator private" on public.creator_private for update to authenticated
  using (creator_id = private.my_creator() or private.admin_can('accounts'))
  with check (creator_id = private.my_creator() or private.admin_can('accounts'));

create policy "public gigs, own drafts, admins all" on public.campaigns for select to anon, authenticated
  using (status <> 'draft' or business_id = private.my_business() or private.is_admin());
create policy "business makes campaigns" on public.campaigns for insert to authenticated
  with check (business_id = private.my_business());
create policy "owner or admin changes campaign" on public.campaigns for update to authenticated
  using (business_id = private.my_business() or private.admin_can('campaigns'))
  with check (business_id = private.my_business() or private.admin_can('campaigns'));
create policy "owner deletes a draft" on public.campaigns for delete to authenticated
  using (business_id = private.my_business() and status = 'draft' and funded = 0);

create policy "creator, its business and admins read videos" on public.submissions for select to authenticated
  using (
    creator_id = private.my_creator()
    or exists (select 1 from public.campaigns c where c.id = campaign_id and c.business_id = private.my_business())
    or private.is_admin()
  );
create policy "creator submits own video" on public.submissions for insert to authenticated
  with check (creator_id = private.my_creator());
create policy "reviewers change videos" on public.submissions for update to authenticated
  using (private.admin_can('videos')) with check (private.admin_can('videos'));

create policy "business and admins read fundings" on public.fundings for select to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id and c.business_id = private.my_business()) or private.is_admin());

create policy "business and admins read wallet" on public.topups for select to authenticated
  using (business_id = private.my_business() or private.is_admin());
create policy "finance adds refunds and adjustments" on public.topups for insert to authenticated
  with check (kind is not null and (private.admin_can('money') or (kind = 'refund' and private.admin_can('campaigns'))));

create policy "creator and admins read withdrawals" on public.withdrawals for select to authenticated
  using (creator_id = private.my_creator() or private.is_admin());
create policy "finance marks transfers" on public.withdrawals for update to authenticated
  using (private.admin_can('money')) with check (private.admin_can('money'));

create policy "admins read audit" on public.audit_log for select to authenticated using (private.is_admin());
create policy "admins write audit" on public.audit_log for insert to authenticated with check (private.is_admin());

/* ------------------------------------------------------------------ brand kit files */

insert into storage.buckets (id, name, public, file_size_limit)
values ('brand-kits', 'brand-kits', true, 10485760)
on conflict (id) do nothing;

-- Files go in a folder named after the uploader's user id.
create policy "upload own brand files" on storage.objects for insert to authenticated
  with check (bucket_id = 'brand-kits' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own brand files" on storage.objects for delete to authenticated
  using (bucket_id = 'brand-kits' and (storage.foldername(name))[1] = (select auth.uid())::text);
