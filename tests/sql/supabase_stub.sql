-- Simulación mínima del entorno de Supabase para pruebas locales
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$
  select coalesce(auth.jwt() ->> 'role', 'anon') $$;
grant execute on all functions in schema auth to anon, authenticated;
-- Como el proyecto real: SIN acceso automático a tablas nuevas (todo se otorga explícitamente).
-- Las funciones nuevas sí quedan ejecutables por omisión (comportamiento de PostgreSQL/Supabase).
alter default privileges in schema public grant execute on functions to anon, authenticated;
create publication supabase_realtime;
