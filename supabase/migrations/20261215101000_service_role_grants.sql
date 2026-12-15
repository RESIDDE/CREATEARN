-- The server (service role key, used by api/tiktok/*) needs the tables too. This project doesn't grant
-- that by default, so grant it now and for tables made later.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
