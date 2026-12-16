-- The audit log also keeps who logged in to the admin and when, and its entries can't be faked.

-- The admin app calls this when it opens. It records each log-in once (at the time it happened), and
-- someone who was still logged in from before as "Opened the admin", once a day (Nigerian time).
-- Returns false for anyone who isn't on the team.
create function public.admin_checkin() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  m public.team_members;
  sess text := left(md5(auth.jwt() ->> 'session_id'), 12);
  since timestamptz;
begin
  if private.admin_role() is null then return false; end if;
  select * into m from public.team_members where user_id = auth.uid();
  perform pg_advisory_xact_lock(hashtext('admin_checkin' || m.id)); -- two tabs opening at once

  if sess is not null and not exists (
    select 1 from public.audit_log where by_member = m.id and action = 'Logged in' and target ->> 'session' = sess
  ) then
    select to_timestamp(min((e ->> 'timestamp')::float8)) into since from jsonb_array_elements(auth.jwt() -> 'amr') e;
    insert into public.audit_log (at, by_member, by_name, role, action, target)
    values (least(now(), coalesce(since, now())), m.id, coalesce(nullif(m.name, ''), m.email), m.role, 'Logged in', jsonb_build_object('type', 'login', 'session', sess));
  end if;

  if not exists (
    select 1 from public.audit_log where by_member = m.id and target ->> 'type' = 'login'
       and at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'
  ) then
    insert into public.audit_log (by_member, by_name, role, action, target)
    values (m.id, coalesce(nullif(m.name, ''), m.email), m.role, 'Opened the admin', '{"type": "login"}');
  end if;
  return true;
end $$;
revoke all on function public.admin_checkin() from public, anon;
grant execute on function public.admin_checkin() to authenticated;

-- Who did it and when come from the server, whatever the browser sends.
create function private.guard_audit() returns trigger
language plpgsql set search_path = '' as $$
declare m public.team_members;
begin
  if private.from_app() then
    if new.target ->> 'type' = 'login' or new.action in ('Logged in', 'Opened the admin') then
      raise exception 'Log-ins are recorded by the server.' using errcode = '42501';
    end if;
    select * into m from public.team_members where user_id = auth.uid();
    new.at := now();
    new.by_member := m.id;
    new.by_name := coalesce(nullif(m.name, ''), m.email);
    new.role := m.role;
  end if;
  return new;
end $$;
create trigger guard_audit before insert on public.audit_log
for each row execute function private.guard_audit();
