-- As soon as someone sends a complaint, they're told we have it: an automatic message in the
-- conversation, and an email. It isn't an answer, so the complaint still waits for the team.
alter table public.complaint_messages add column auto boolean not null default false;

create function private.complaint_received() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  if exists (select 1 from public.complaint_messages where complaint_id = new.complaint_id and id <> new.id) then return null; end if; -- only for the first message
  insert into public.complaint_messages (complaint_id, from_team, auto, by_name, text, at)
  values (new.complaint_id, true, true, 'Createarn',
          'Thanks for writing to us. We''ve received your complaint, and someone on our team will look into it as soon as possible. You''ll see our reply here.',
          new.at + interval '1 millisecond');
  -- They're looking at it now, so it doesn't count as a new reply.
  update public.complaints set seen_at = new.at + interval '1 millisecond' where id = new.complaint_id returning * into c;
  perform private.queue_email(
    coalesce((select user_id from public.creators where id = c.creator_id), (select user_id from public.businesses where id = c.business_id)),
    'complaint_received', jsonb_build_object('topic', c.topic, 'text', nullif(new.text, c.topic), 'side', case when c.creator_id is null then 'business' else 'creator' end));
  return null;
end $$;
revoke all on function private.complaint_received from public, anon, authenticated;
create trigger complaint_received after insert on public.complaint_messages
for each row when (not new.from_team) execute function private.complaint_received();
