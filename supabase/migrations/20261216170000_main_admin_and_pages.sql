-- One main admin (role 'owner'), who can't be changed or removed from the app. They add admin users
-- (role 'staff') and tick the pages each one gets. A page lets someone see it and act on it; the
-- rules below hold in the database too, whatever the app shows.

alter table public.team_members add column pages text[] not null default '{}';
alter table public.team_members drop constraint team_members_role_check;
update public.team_members set pages = case role
    when 'finance' then '{overview,money,campaigns}'::text[]
    when 'reviewer' then '{videos}'::text[]
    when 'support' then '{creators,businesses}'::text[] else '{}'::text[] end,
  role = case role when 'owner' then 'owner' else 'staff' end;
-- Run the waiting "there must be an owner" check now: the table can't be altered while it's pending.
set constraints all immediate;
alter table public.team_members add constraint team_members_role_check check (role in ('owner', 'staff'));
alter table public.team_members alter column role set default 'staff';
alter table public.team_members add constraint team_members_pages_check
  check (pages <@ '{overview,videos,campaigns,creators,businesses,money,audit,settings}'::text[]);
create unique index one_main_admin on public.team_members (role) where role = 'owner';

-- May the caller use this admin page? The main admin may use them all; 'team' is theirs alone.
create or replace function private.admin_can(perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select m.role = 'owner' or perm = any (m.pages) from public.team_members m
     where m.user_id = auth.uid() and private.admin_role() is not null
  ), false)
$$;

-- Nobody can touch the main admin from the app, or make a second one.
create or replace function private.guard_team() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() then
    if tg_op = 'DELETE' and old.role = 'owner' then
      raise exception 'The main admin can''t be removed.' using errcode = '42501';
    elsif tg_op = 'INSERT' then
      if new.role = 'owner' then raise exception 'There is only one main admin.' using errcode = '42501'; end if;
      new.user_id := null; -- joined by signing in, never by hand
      new.status := 'invited';
    elsif tg_op = 'UPDATE' then
      if new.role is distinct from old.role or new.email is distinct from old.email
         or new.user_id is distinct from old.user_id or new.status is distinct from old.status then
        raise exception 'Only the name and pages of an admin user can be changed.' using errcode = '42501';
      end if;
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger guard_team before insert or update or delete on public.team_members
for each row execute function private.guard_team();

-- Suspending someone needs that person's page: creators or businesses.
create or replace function private.guard_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() and not private.admin_can(tg_table_name) then
    if new.suspended is distinct from old.suspended or new.suspend_reason is distinct from old.suspend_reason
       or new.user_id is distinct from old.user_id or new.id is distinct from old.id then
      raise exception 'Only the Createarn team can change that.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create or replace function private.guard_creator_private() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.from_app() and not private.admin_can('creators') then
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
alter policy "owner or admin updates business" on public.businesses
  using (user_id = (select auth.uid()) or private.admin_can('businesses'))
  with check (user_id = (select auth.uid()) or private.admin_can('businesses'));
alter policy "self or admin updates creator" on public.creators
  using (user_id = (select auth.uid()) or private.admin_can('creators'))
  with check (user_id = (select auth.uid()) or private.admin_can('creators'));
alter policy "self or admin updates creator private" on public.creator_private
  using (creator_id = private.my_creator() or private.admin_can('creators'))
  with check (creator_id = private.my_creator() or private.admin_can('creators'));

-- Private details and money can only be read by admin users whose pages show them.
alter policy "self or admin reads creator private" on public.creator_private
  using (creator_id = private.my_creator() or private.admin_can('creators') or private.admin_can('money'));
alter policy "owner or admin reads business contact" on public.business_private
  using (business_id = private.my_business() or private.admin_can('businesses') or private.admin_can('money'));
alter policy "business and admins read wallet" on public.topups
  using (business_id = private.my_business() or private.admin_can('overview') or private.admin_can('money')
         or private.admin_can('businesses') or private.admin_can('campaigns'));
alter policy "creator and admins read withdrawals" on public.withdrawals
  using (creator_id = private.my_creator() or private.admin_can('overview') or private.admin_can('money') or private.admin_can('creators'));
alter policy "admins read audit" on public.audit_log using (private.admin_can('audit'));
alter policy "admins and self read team" on public.team_members
  using (private.admin_can('team') or user_id = (select auth.uid()));

-- New videos to decide on: emailed to the main admin and everyone with the Videos page.
create or replace function private.email_team(d jsonb) returns void
language sql security definer set search_path = '' as $$
  select private.queue_email(m.user_id, 'team_videos', d) from public.team_members m
   where m.status = 'active' and (m.role = 'owner' or 'videos' = any (m.pages)) and m.user_id is not null
$$;

-- Someone's very first emailed link also creates their login, and Supabase records it as
-- "email/signup" instead of "otp" or "magiclink". It proves the address is theirs just the same,
-- so a new admin user gets in on the first link. A password sign-in still never counts.
create or replace function private.email_session() returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) e
    where e ->> 'method' in ('otp', 'magiclink', 'email/signup')
  )
$$;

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
    raise exception 'This email isn''t on the Createarn team. Ask the main admin to add you.' using errcode = '42501';
  end if;
  return m;
end $$;
