-- This project doesn't give the API roles access to new tables by default. Grant it here;
-- Row Level Security (see the schema migration) still decides which rows each person sees.
grant usage on schema public to anon, authenticated;

grant select on public.settings, public.businesses, public.campaigns to anon;

grant select on all tables in schema public to authenticated;
grant insert on public.campaigns, public.submissions, public.topups, public.audit_log, public.team_members to authenticated;
grant update on public.settings, public.businesses, public.business_private, public.creators, public.creator_private,
  public.campaigns, public.submissions, public.withdrawals, public.team_members to authenticated;
grant delete on public.campaigns, public.team_members to authenticated;

grant execute on all functions in schema private to anon, authenticated;
