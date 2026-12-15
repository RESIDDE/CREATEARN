-- Pay is rounded to the kobo, so amounts stay clean.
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
  return round(greatest(0, least(
    due,
    greatest(0, pool - spent - c.refunded),
    greatest(0, pool * c.cap_pct / 100 - mine),
    case when c.max_per_video > 0 then c.max_per_video else due end
  )), 2); -- to the kobo
end $$;
