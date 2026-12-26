-- 1. A business can close a campaign nobody has sent a video to, and gets all its money back in its
--    wallet, fee included. The campaign and its payments stay as a record. (A campaign that was never
--    funded can be deleted: that rule has been there from the start.)
-- 2. Topping up a campaign whose money ran out opens it again. One that was closed (ended_by) stays closed.

create or replace function public.close_campaign(p_campaign text) returns numeric
language plpgsql security definer set search_path = '' as $$
declare b text := private.my_business(); c public.campaigns; pool numeric;
begin
  if b is null then raise exception 'Log in as a business first.' using errcode = '42501'; end if;
  if exists (select 1 from public.businesses where id = b and suspended) then
    raise exception 'This account is suspended.' using errcode = '42501';
  end if;
  perform 1 from public.businesses where id = b for update; -- one wallet move at a time
  perform pg_advisory_xact_lock(hashtextextended('gig/' || p_campaign, 0)); -- see guard_submission_joining
  select * into c from public.campaigns where id = p_campaign for update;
  if c.id is null or c.business_id <> b then raise exception 'That campaign isn''t yours.' using errcode = '42501'; end if;
  if c.status not in ('active', 'paused') or c.funded <= 0 or c.spent <> 0 or c.refunded <> 0 then
    raise exception 'This campaign can''t be closed here.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.submissions where campaign_id = c.id) then
    raise exception 'A creator has already sent a video, so you can''t close this campaign yourself. Pause it, or contact us.' using errcode = 'P0001';
  end if;
  pool := c.funded * (1 - c.fee / 100);
  update public.campaigns
     set status = 'finished', ended_by = 'business', refunded = pool, refunded_fee = c.funded - pool
   where id = c.id;
  insert into public.topups (business_id, campaign_id, amount, fee, reference, kind, note)
  values (b, c.id, c.funded, c.funded - pool, 'RFD_' || upper(private.new_id('')), 'refund', 'Refund from “' || c.title || '”');
  return c.funded;
end $$;
revoke all on function public.close_campaign from public, anon;
grant execute on function public.close_campaign to authenticated;

create or replace function private.guard_submission_joining() returns trigger
language plpgsql set search_path = '' as $$
declare x jsonb; need int; most int; has int; sent int;
begin
  if not private.from_app() or private.is_admin() then return new; end if;
  -- Shared with other videos, but not with close_campaign: a gig can't be closed, and its money sent
  -- back, in the same moment a video is being sent to it.
  perform pg_advisory_xact_lock_shared(hashtextextended('gig/' || new.campaign_id, 0));
  select extra into x from public.campaigns where id = new.campaign_id and status = 'active';
  if not found then raise exception 'This campaign is not taking videos right now' using errcode = 'P0001'; end if;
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
  if p.kind = 'campaign' and c.id is not null and (c.status <> 'finished' or c.ended_by is null) then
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
  if c.status = 'finished' and c.ended_by is not null then raise exception 'This campaign has ended.' using errcode = 'P0001'; end if;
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
