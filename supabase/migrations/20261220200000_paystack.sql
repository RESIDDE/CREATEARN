-- Real Paystack (api/paystack/*). Money is now recorded only by the server, after Paystack itself
-- confirms it: the browser can no longer say "this payment worked" or "this withdrawal was sent".

/* ------------------------------------------------------------------ money in */

-- One row per Paystack checkout a business starts. The server makes it before sending them to
-- Paystack, and credits it once Paystack's own API says the reference was paid in full.
create table public.payments (
  reference text primary key,
  business_id text not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('wallet', 'campaign')),
  campaign_id text references public.campaigns (id) on delete set null,
  amount numeric not null check (amount >= 100),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  channel text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on public.payments (business_id);
alter table public.payments enable row level security;
-- Read-only for the business and the money team; only the server (service role) writes.
create policy "business and admins read payments" on public.payments for select to authenticated
  using (business_id = private.my_business() or private.admin_can('money'));

-- The server calls this after Paystack confirmed `p_amount` naira for the reference. Calling it again
-- for the same reference does nothing, so the webhook and the browser's return can both call it.
create or replace function public.credit_payment(p_reference text, p_amount numeric, p_channel text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  p public.payments;
  c public.campaigns;
begin
  select * into p from public.payments where reference = p_reference for update;
  if p.reference is null then raise exception 'Unknown payment %', p_reference using errcode = 'P0001'; end if;
  if p.status = 'paid' then return 'already'; end if;
  if p_amount is distinct from p.amount then
    raise exception 'Payment % was for ₦%, Paystack confirmed ₦%', p_reference, p.amount, p_amount using errcode = 'P0001';
  end if;
  perform 1 from public.businesses where id = p.business_id for update; -- one wallet move at a time
  if p.kind = 'campaign' then
    select * into c from public.campaigns where id = p.campaign_id for update;
  end if;
  if p.kind = 'campaign' and c.id is not null and c.status <> 'finished' then
    insert into public.fundings (campaign_id, amount, reference, source) values (c.id, p.amount, p.reference, 'paystack');
    update public.campaigns
       set funded = funded + p.amount, status = case when status = 'paused' then 'paused' else 'active' end
     where id = c.id;
  else
    -- A wallet top-up, or the campaign ended or was deleted while they paid: it goes to their wallet.
    insert into public.topups (business_id, amount, reference, note)
    values (p.business_id, p.amount, p.reference, case when p.kind = 'campaign' then 'Paid for a campaign that had ended' end);
  end if;
  update public.payments set status = 'paid', paid_at = now(), channel = p_channel where reference = p.reference;
  return 'credited';
end $$;

-- Paying with Paystack now goes through the server; the browser only moves wallet money into campaigns.
create or replace function public.fund_campaign(p_campaign text, p_amount numeric, p_source text, p_reference text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  b text := private.my_business();
  c public.campaigns;
  nid text := private.new_id('f');
  bal numeric;
begin
  if b is null then raise exception 'Log in as a business first.' using errcode = '42501'; end if;
  if p_source is distinct from 'wallet' then
    raise exception 'Pay with Paystack in the payment window.' using errcode = '42501';
  end if;
  perform 1 from public.businesses where id = b for update; -- one wallet move at a time
  select * into c from public.campaigns where id = p_campaign for update;
  if c.id is null or c.business_id <> b then raise exception 'That campaign isn''t yours.' using errcode = '42501'; end if;
  if c.status = 'finished' then raise exception 'This campaign has ended.' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount < 100 then raise exception 'Amount too small' using errcode = 'P0001'; end if;
  bal := private.wallet_balance(b);
  if p_amount > bal then
    raise exception 'Your wallet has ₦%. Fund it first.', to_char(floor(bal), 'FM999,999,999,990') using errcode = 'P0001';
  end if;
  insert into public.fundings (id, campaign_id, amount, reference, source) values (nid, c.id, round(p_amount), p_reference, 'wallet');
  update public.campaigns
     set funded = funded + round(p_amount), status = case when status = 'paused' then 'paused' else 'active' end
   where id = c.id;
  return nid;
end $$;

/* ------------------------------------------------------------------ money out */

-- null = sent, 'pending' = Paystack is sending it, 'failed' = it didn't arrive (the money is back in the wallet).
alter table public.withdrawals drop constraint if exists withdrawals_status_check;
alter table public.withdrawals add constraint withdrawals_status_check check (status in ('pending', 'failed'));

-- The server starts a withdrawal of everything the creator can take out. Returns the amount and the
-- Paystack transfer recipient saved with their bank account.
create or replace function public.start_withdrawal(p_creator text, p_reference text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.creator_private;
  amt numeric;
begin
  perform 1 from public.creators where id = p_creator for update;
  if exists (select 1 from public.creators where id = p_creator and suspended) then
    raise exception 'This account is suspended.' using errcode = '42501';
  end if;
  select * into p from public.creator_private where creator_id = p_creator;
  if p.standing = 'restricted' then
    raise exception 'Withdrawals are paused while we review your account. We''ll email you when it''s done.' using errcode = 'P0001';
  end if;
  if p.bank is null then raise exception 'Add your bank account first' using errcode = 'P0001'; end if;
  if coalesce(p.bank ->> 'recipient', '') = '' then
    raise exception 'Confirm your bank account again in Profile, so Paystack can pay into it.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.withdrawals where creator_id = p_creator and status = 'pending') then
    raise exception 'Your last withdrawal is still on its way. Try again once it arrives.' using errcode = 'P0001';
  end if;
  amt := floor(
      coalesce((select sum(pay) from public.submissions where creator_id = p_creator and status = 'paid' and release_at <= now()), 0)
    - coalesce((select sum(amount) from public.withdrawals where creator_id = p_creator and status is distinct from 'failed'), 0));
  if amt < 100 then raise exception 'Minimum withdrawal is ₦100' using errcode = 'P0001'; end if;
  insert into public.withdrawals (id, creator_id, amount, reference, status) values (private.new_id('w'), p_creator, amt, p_reference, 'pending');
  return jsonb_build_object('amount', amt, 'recipient', p.bank ->> 'recipient');
end $$;

-- Paystack's answer about a transfer. A transfer that was sent and later reversed also counts as failed,
-- which puts the money back in the creator's wallet.
create or replace function public.finish_withdrawal(p_reference text, p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.withdrawals
     set status = case when p_ok then null else 'failed' end
   where reference = p_reference
     and (status = 'pending' or (status is null and not p_ok));
end $$;

/* ------------------------------------------------------------------ bank accounts */

-- The bank account is saved by the server after Paystack confirms the name (api/paystack/bank), with
-- the transfer recipient Paystack pays into. The app can't write it any more.
create or replace function private.guard_creator_private() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() and not private.admin_can('creators') then
    if tg_op = 'INSERT' then
      if new.standing is not null or new.moderation <> '[]'::jsonb or new.risk_cleared_at is not null or new.bank is not null then
        raise exception 'Only the Createarn team can change that.' using errcode = '42501';
      end if;
    elsif new.standing is distinct from old.standing or new.moderation is distinct from old.moderation
       or new.risk_cleared_at is distinct from old.risk_cleared_at or new.risk_cleared_score is distinct from old.risk_cleared_score
       or new.creator_id is distinct from old.creator_id then
      raise exception 'Only the Createarn team can change that.' using errcode = '42501';
    elsif new.bank is distinct from old.bank then
      raise exception 'Bank accounts are confirmed with Paystack. Use Verify and save in your Profile.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

/* ------------------------------------------------------------------ who can call what */

revoke all on function public.credit_payment, public.start_withdrawal, public.finish_withdrawal from public, anon, authenticated;
grant execute on function public.credit_payment, public.start_withdrawal, public.finish_withdrawal to service_role;
-- Recording a top-up or a withdrawal from the browser is no longer allowed.
revoke execute on function public.top_up_wallet, public.withdraw from authenticated;
