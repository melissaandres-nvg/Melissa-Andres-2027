-- =====================================================================
-- ESQUEMA SUPABASE · Invitados, pases y confirmaciones
-- ---------------------------------------------------------------------
-- Cómo usarlo:
--   1. Crea un proyecto en https://supabase.com
--   2. SQL Editor → pega TODO este archivo → Run.
--   3. Authentication → Users → Add user (tu correo y contraseña).
--   4. Ejecuta (con tu correo):
--        insert into public.administradores (email) values ('tu@correo.com');
--   5. En js/config.js → datos: modo 'supabase', url y anonKey.
--
-- Seguridad:
--   - RLS activado: el público (anon) NO puede leer la tabla.
--   - La invitación solo puede pedir UN invitado por su código mediante
--     obtener_invitacion(), que devuelve únicamente datos públicos.
--   - confirmar_asistencia() valida en el servidor que no se excedan
--     los pases asignados.
--   - Solo los correos en "administradores" pueden ver y editar todo.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Administradores autorizados ----------
create table if not exists public.administradores (
  email text primary key
);
alter table public.administradores enable row level security;
-- Sin políticas: nadie la lee desde el navegador. Se administra en el SQL Editor.

-- ---------- Código aleatorio no predecible ----------
create or replace function public.generar_codigo(largo int default 10)
returns text language plpgsql volatile as $$
declare
  alfabeto text := 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := gen_random_bytes(largo);
  resultado text := '';
begin
  for i in 0..largo - 1 loop
    resultado := resultado || substr(alfabeto, (get_byte(bytes, i) % length(alfabeto)) + 1, 1);
  end loop;
  return resultado;
end $$;

-- ---------- Invitados ----------
create table if not exists public.invitados (
  uid             uuid primary key default gen_random_uuid(),
  codigo          text not null unique default public.generar_codigo(10)
                  check (codigo ~ '^[A-Za-z0-9_-]{3,40}$'),
  activo          boolean not null default true,
  tipo            text not null default 'general',
  nombres         text[] not null check (array_length(nombres, 1) >= 1),
  pases           int not null default 1 check (pases between 1 and 50),
  telefono        text,
  saludo          text,
  titulo          text,
  mensaje         text,
  imagen          text,
  estado          text not null default 'pendiente'
                  check (estado in ('pendiente', 'confirmado', 'parcial', 'rechazado')),
  confirmados     int not null default 0,
  asistentes      text,
  mensaje_novios  text,
  notas           text,
  respondido_en   timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint confirmados_validos check (confirmados >= 0 and confirmados <= pases)
);

create or replace function public.tocar_actualizado()
returns trigger language plpgsql as $$
begin new.actualizado_en := now(); return new; end $$;

drop trigger if exists invitados_actualizado on public.invitados;
create trigger invitados_actualizado before update on public.invitados
for each row execute function public.tocar_actualizado();

-- ---------- RLS ----------
alter table public.invitados enable row level security;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.administradores
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

drop policy if exists "admins gestionan invitados" on public.invitados;
create policy "admins gestionan invitados" on public.invitados
  for all to authenticated
  using (public.es_admin())
  with check (public.es_admin());

revoke all on public.invitados from anon;

-- ---------- Funciones públicas (las usa la invitación) ----------
-- Devuelve SOLO los datos públicos de UN invitado activo.
create or replace function public.obtener_invitacion(p_codigo text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', codigo, 'activo', activo, 'tipo', tipo, 'nombres', nombres,
    'saludo', saludo, 'titulo', titulo, 'mensaje', mensaje,
    'imagen', imagen, 'pases', pases
  )
  from public.invitados
  where codigo = p_codigo and activo
  limit 1;
$$;

-- Registra la confirmación validando los pases en el servidor.
create or replace function public.confirmar_asistencia(
  p_codigo text, p_asiste boolean, p_confirmados int,
  p_asistentes text default null, p_mensaje text default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  r public.invitados;
  n int;
begin
  select * into r from public.invitados where codigo = p_codigo and activo for update;
  if not found then
    raise exception 'Invitación no válida';
  end if;

  n := case when p_asiste then coalesce(p_confirmados, 0) else 0 end;
  if p_asiste and n < 1 then
    raise exception 'Indica cuántas personas asistirán';
  end if;
  if n > r.pases then
    raise exception 'La confirmación excede los % pases asignados', r.pases;
  end if;

  update public.invitados set
    estado = case when n = 0 then 'rechazado' when n < r.pases then 'parcial' else 'confirmado' end,
    confirmados = n,
    asistentes = left(nullif(trim(p_asistentes), ''), 500),
    mensaje_novios = left(nullif(trim(p_mensaje), ''), 1000),
    respondido_en = now()
  where uid = r.uid;

  return json_build_object('ok', true, 'pases', r.pases, 'confirmados', n);
end $$;

revoke all on function public.obtener_invitacion(text) from public;
revoke all on function public.confirmar_asistencia(text, boolean, int, text, text) from public;
grant execute on function public.obtener_invitacion(text) to anon, authenticated;
grant execute on function public.confirmar_asistencia(text, boolean, int, text, text) to anon, authenticated;

-- ---------- Tiempo real para el panel ----------
do $$ begin
  alter publication supabase_realtime add table public.invitados;
exception when duplicate_object then null; end $$;
