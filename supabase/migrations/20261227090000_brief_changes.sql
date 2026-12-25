-- Creators are told when a live gig's brief changed in the last 7 days, so nobody films to old rules.
-- The edit history itself stays private: old and new are given only for the short settings below, and
-- anything else (the brief's text, files, address, links, WhatsApp) is only named as updated.
-- Several edits count as one: what it was at first, and what it is now. Null when nothing changed.
create or replace function public.brief_changes(p_campaign text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with e as (
    select e.id, e.at, d.key, d.value
      from public.edits e
      join public.campaigns c on c.id = e.ref_id and c.status <> 'draft'
      cross join lateral jsonb_each(e.changes) d
     where e.kind = 'campaign' and e.ref_id = p_campaign and e.live and e.brief
       and e.at > now() - interval '7 days' and d.key = any (private.brief_fields())
  ), net as (
    select key, max(at) as at,
           (array_agg(value -> 'from' order by id))[1] as was,
           (array_agg(value -> 'to' order by id desc))[1] as now
      from e group by key
  ), left_over as (
    select *, key in ('hashtag', 'hashtags', 'tagHandles', 'collab', 'length', 'advert', 'advertStart') as shown
      from net where private.plain(was) is distinct from private.plain(now)
  )
  select case when count(*) > 0 then jsonb_build_object(
      'at', max(at),
      'changes', coalesce(jsonb_object_agg(key, jsonb_build_object('from', was, 'to', now)) filter (where shown), '{}'::jsonb),
      'updated', coalesce(jsonb_agg(key order by key) filter (where not shown), '[]'::jsonb)) end
    from left_over
$$;
revoke all on function public.brief_changes from public, anon;
grant execute on function public.brief_changes to authenticated;
