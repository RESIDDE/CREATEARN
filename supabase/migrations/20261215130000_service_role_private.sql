-- The guard triggers call helpers in the private schema. The server (service role) writes rows too,
-- for example TikTok insights on a video, so it needs to be able to run those helpers.
grant usage on schema private to service_role;
grant execute on all functions in schema private to service_role;
alter default privileges in schema private grant execute on functions to service_role;
