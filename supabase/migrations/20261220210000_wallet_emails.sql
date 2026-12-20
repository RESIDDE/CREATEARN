-- Email the business when money lands in its wallet: a Paystack top-up, or a refund from a campaign
-- that ended. Admin adjustments ('adjust') don't send anything.
create or replace function private.notify_topup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select user_id from public.businesses where id = new.business_id);
begin
  if new.kind is null and new.amount > 0 then
    perform private.queue_email(uid, 'wallet_funded',
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'note', new.note));
  elsif new.kind = 'refund' and new.amount > 0 then
    perform private.queue_email(uid, 'wallet_refund',
      jsonb_build_object('amount', new.amount,
        'campaign', (select title from public.campaigns where id = new.campaign_id)));
  end if;
  return null;
exception when others then
  raise warning 'notify_topup: %', sqlerrm;
  return null;
end $$;
create trigger notify_topup after insert on public.topups
for each row execute function private.notify_topup();
revoke execute on function private.notify_topup() from public, anon, authenticated;
