-- =====================================================================
-- MIGRACIÓN · Pases QR y control de acceso
-- ---------------------------------------------------------------------
-- Ejecuta este archivo DESPUÉS de supabase/esquema.sql
-- (SQL Editor → pega TODO → Run). Se puede ejecutar varias veces:
-- no borra invitados, confirmaciones ni ingresos existentes.
--
-- Qué agrega:
--   invitados        + folio, qr_token, qr_estado, pases_ingresados,
--                      observaciones, qr_actualizado_en
--   roles_usuario    administradores y operadores de acceso
--   accesos          cada ingreso, rechazo o corrección (historial)
--   auditoria        cada cambio a un invitado (antes / después)
--   regalos          entregas de regalos con el mismo QR (no consumen pases)
--   Funciones RPC    consultar_pase, registrar_ingreso (atómica e
--                    idempotente), buscar_invitados, historial_accesos,
--                    lista_contingencia, corregir_acceso, cancelar_qr,
--                    reactivar_qr, regenerar_qr, obtener_pase,
--                    asignar_rol, quitar_rol, listar_roles,
--                    consultar_regalo, registrar_regalo, buscar_regalos,
--                    historial_regalos, corregir_regalos
--   Roles            admin · operador (acceso) · regalos (entrega de regalos)
--
-- Seguridad:
--   - RLS en todas las tablas. Ni el público ni los operadores pueden
--     escribir directamente: todo pasa por funciones que validan el rol
--     en el servidor.
--   - El QR solo contiene un token aleatorio de 144 bits. No contiene
--     nombres, pases ni datos personales.
--   - pases_ingresados solo cambia mediante registrar_ingreso() o
--     corregir_acceso(); un UPDATE directo es rechazado.
--
-- Después de ejecutarlo:
--   1. Authentication → Users → Add user (correo y contraseña de cada
--      administrador u operador; marca "Auto Confirm User").
--   2. Asigna roles (o desde el panel → Usuarios y roles):
--        select public.asignar_rol_inicial('tu@correo.com', 'admin');
--      (solo funciona desde el SQL Editor; después usa el panel)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. ROLES
-- ---------------------------------------------------------------------
create table if not exists public.roles_usuario (
  email      text primary key check (email = lower(email)),
  rol        text not null,
  nombre     text,
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);
alter table public.roles_usuario drop constraint if exists roles_usuario_rol_check;
alter table public.roles_usuario add constraint roles_usuario_rol_check check (rol in ('admin', 'operador', 'regalos'));
alter table public.roles_usuario enable row level security;
revoke all on public.roles_usuario from anon, authenticated;

-- Los administradores registrados con el esquema anterior conservan su acceso.
insert into public.roles_usuario (email, rol)
select lower(email), 'admin' from public.administradores
on conflict (email) do nothing;

create or replace function public.email_actual()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.rol_actual()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select rol from public.roles_usuario where email = public.email_actual() and activo and public.email_actual() <> ''),
    (select 'admin' from public.administradores where lower(email) = public.email_actual() and public.email_actual() <> '' limit 1)
  );
$$;

-- Misma firma que en esquema.sql: la política existente de invitados la sigue usando.
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() = 'admin', false);
$$;

create or replace function public.es_operador()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() in ('admin', 'operador'), false);
$$;

-- Operador de regalos (o administrador)
create or replace function public.es_regalos()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() in ('admin', 'regalos'), false);
$$;

-- Primer administrador. Solo se puede usar desde el SQL Editor (no tiene
-- permisos para anon/authenticated).
create or replace function public.asignar_rol_inicial(p_email text, p_rol text default 'admin')
returns void language sql security definer set search_path = public as $$
  insert into public.roles_usuario (email, rol) values (lower(trim(p_email)), p_rol)
  on conflict (email) do update set rol = excluded.rol, activo = true;
$$;
revoke all on function public.asignar_rol_inicial(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. INVITADOS: folio, token QR y control de ingresos
-- ---------------------------------------------------------------------
create or replace function public.generar_token_qr()
returns text language sql volatile as $$
  -- 18 bytes aleatorios = 144 bits → 24 caracteres URL-safe, sin sesgo.
  select translate(encode(gen_random_bytes(18), 'base64'), '+/', '-_');
$$;

create sequence if not exists public.invitados_folio_seq;

alter table public.invitados add column if not exists folio text;
alter table public.invitados add column if not exists qr_token text;
alter table public.invitados add column if not exists qr_estado text not null default 'activo';
alter table public.invitados add column if not exists pases_ingresados int not null default 0;
alter table public.invitados add column if not exists observaciones text;
alter table public.invitados add column if not exists qr_actualizado_en timestamptz;
alter table public.invitados add column if not exists regalos_entregados int not null default 0;
alter table public.invitados add column if not exists regalo_ultimo_en timestamptz;

-- Folios para los invitados que ya existían (en orden de alta)
with pendientes as (
  select uid from public.invitados where folio is null order by creado_en, uid
)
update public.invitados i
set folio = 'MA-' || lpad(nextval('public.invitados_folio_seq')::text, 4, '0')
from pendientes p where i.uid = p.uid;

update public.invitados set qr_token = public.generar_token_qr() where qr_token is null;

alter table public.invitados alter column qr_token set default public.generar_token_qr();
alter table public.invitados alter column qr_token set not null;
alter table public.invitados alter column folio set not null;

do $$ begin
  alter table public.invitados add constraint invitados_folio_unico unique (folio);
exception when duplicate_object or duplicate_table then null; end $$;
do $$ begin
  alter table public.invitados add constraint invitados_qr_token_unico unique (qr_token);
exception when duplicate_object or duplicate_table then null; end $$;
do $$ begin
  alter table public.invitados add constraint invitados_qr_estado_valido check (qr_estado in ('activo', 'cancelado'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.invitados add constraint invitados_qr_token_formato check (qr_token ~ '^[A-Za-z0-9_-]{20,64}$');
exception when duplicate_object then null; end $$;
do $$ begin
  -- Nunca más ingresos que pases asignados (también protege si se reducen los pases)
  alter table public.invitados add constraint ingresados_validos check (pases_ingresados >= 0 and pases_ingresados <= pases);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.invitados add constraint regalos_validos check (regalos_entregados between 0 and 100);
exception when duplicate_object then null; end $$;

-- Folio automático para invitados nuevos
create or replace function public.asignar_folio()
returns trigger language plpgsql as $$
begin
  if new.folio is null or new.folio = '' then
    new.folio := 'MA-' || lpad(nextval('public.invitados_folio_seq')::text, 4, '0');
  end if;
  if new.qr_token is null or new.qr_token = '' then
    new.qr_token := public.generar_token_qr();
  end if;
  return new;
end $$;

drop trigger if exists invitados_folio on public.invitados;
create trigger invitados_folio before insert on public.invitados
for each row execute function public.asignar_folio();

-- pases_ingresados solo cambia dentro de las funciones de acceso
create or replace function public.proteger_ingresos()
returns trigger language plpgsql as $$
begin
  if new.pases_ingresados is distinct from old.pases_ingresados
     and coalesce(current_setting('acceso.rpc', true), '') <> 'on' then
    raise exception 'Los ingresos solo se modifican desde el control de acceso o con corregir_acceso()';
  end if;
  if new.regalos_entregados is distinct from old.regalos_entregados
     and coalesce(current_setting('acceso.rpc', true), '') <> 'on' then
    raise exception 'Los regalos solo se modifican desde el control de regalos o con corregir_regalos()';
  end if;
  if new.qr_token is distinct from old.qr_token then
    new.qr_actualizado_en := now();
  end if;
  return new;
end $$;

drop trigger if exists invitados_proteger_ingresos on public.invitados;
create trigger invitados_proteger_ingresos before update on public.invitados
for each row execute function public.proteger_ingresos();

create index if not exists invitados_nombres_idx on public.invitados using gin (nombres);

-- ---------------------------------------------------------------------
-- 3. ACCESOS (historial de ingresos, rechazos y correcciones)
-- ---------------------------------------------------------------------
create table if not exists public.accesos (
  id                  bigint generated always as identity primary key,
  invitado_uid        uuid references public.invitados(uid) on delete set null,
  folio               text,
  nombres             text,
  tipo                text not null check (tipo in ('ingreso', 'rechazo', 'correccion')),
  personas            int not null default 0,
  ingresados_antes    int,
  ingresados_despues  int,
  motivo              text,
  origen              text check (origen in ('qr', 'manual', 'admin')),
  observaciones       text,
  usuario_email       text,
  usuario_id          uuid,
  dispositivo         text,
  idempotency_key     uuid unique,
  creado_en           timestamptz not null default now()
);
create index if not exists accesos_creado_idx on public.accesos (creado_en desc);
create index if not exists accesos_invitado_idx on public.accesos (invitado_uid, creado_en desc);

alter table public.accesos enable row level security;
revoke all on public.accesos from anon;
revoke insert, update, delete, truncate on public.accesos from authenticated;
grant select on public.accesos to authenticated;
drop policy if exists "operadores leen accesos" on public.accesos;
create policy "operadores leen accesos" on public.accesos
  for select to authenticated using (public.es_operador());

-- ---------------------------------------------------------------------
-- 4. AUDITORÍA (historial de movimientos sobre invitados)
-- ---------------------------------------------------------------------
create table if not exists public.auditoria (
  id             bigint generated always as identity primary key,
  tabla          text not null,
  registro_uid   uuid,
  folio          text,
  accion         text not null,
  usuario_email  text,
  motivo         text,
  cambios        jsonb,
  creado_en      timestamptz not null default now()
);
create index if not exists auditoria_creado_idx on public.auditoria (creado_en desc);
alter table public.auditoria enable row level security;
revoke all on public.auditoria from anon;
revoke insert, update, delete, truncate on public.auditoria from authenticated;
grant select on public.auditoria to authenticated;
drop policy if exists "admins leen auditoria" on public.auditoria;
create policy "admins leen auditoria" on public.auditoria
  for select to authenticated using (public.es_admin());

create or replace function public.auditar_invitados()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cambios jsonb := '{}'::jsonb;
  k text;
  a jsonb; d jsonb;
  quien text := nullif(public.email_actual(), '');
begin
  if tg_op = 'UPDATE' then
    a := to_jsonb(old); d := to_jsonb(new);
    for k in select jsonb_object_keys(d) loop
      if k not in ('actualizado_en') and (a -> k) is distinct from (d -> k) then
        cambios := cambios || jsonb_build_object(k, jsonb_build_object('antes', a -> k, 'despues', d -> k));
      end if;
    end loop;
    if cambios = '{}'::jsonb then return new; end if;
  elsif tg_op = 'INSERT' then
    cambios := to_jsonb(new) - 'qr_token';
  else
    cambios := to_jsonb(old) - 'qr_token';
  end if;
  -- El token nunca se copia a la auditoría
  if cambios ? 'qr_token' then cambios := cambios - 'qr_token' || '{"qr_token":"(regenerado)"}'::jsonb; end if;

  insert into public.auditoria (tabla, registro_uid, folio, accion, usuario_email, motivo, cambios)
  values ('invitados', coalesce(new.uid, old.uid), coalesce(new.folio, old.folio), lower(tg_op),
          coalesce(quien, case when auth.role() = 'anon' then 'invitado (enlace)' else 'sistema' end),
          nullif(current_setting('acceso.motivo', true), ''), cambios);
  return coalesce(new, old);
end $$;

drop trigger if exists invitados_auditoria on public.invitados;
create trigger invitados_auditoria after insert or update or delete on public.invitados
for each row execute function public.auditar_invitados();

-- ---------------------------------------------------------------------
-- 5. RESUMEN DE UN PASE + SEMÁFORO (lo calcula el servidor)
--    verde    código válido y acceso disponible
--    amarillo ingreso parcial, confirmación pendiente o requiere revisión
--    rojo     inválido, cancelado o pases agotados
-- ---------------------------------------------------------------------
create or replace function public.resumen_pase(r public.invitados)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  disp int := r.pases - r.pases_ingresados;
  motivos text[] := '{}';
  sem text;
  conf int := case when r.estado in ('confirmado', 'parcial') then r.confirmados else 0 end;
begin
  if not r.activo or r.qr_estado = 'cancelado' then
    sem := 'rojo'; motivos := array['Pase cancelado'];
  elsif disp <= 0 then
    sem := 'rojo'; motivos := array['Pases agotados: ya ingresaron las ' || r.pases || ' personas autorizadas'];
  else
    if r.estado = 'pendiente' then motivos := motivos || 'Confirmación pendiente'::text; end if;
    if r.estado = 'rechazado' then motivos := motivos || 'Había indicado que no asistiría'::text; end if;
    if r.pases_ingresados > 0 then
      motivos := motivos || ('Ingreso parcial: ya entraron ' || r.pases_ingresados || ' de ' || r.pases)::text;
    end if;
    if r.estado in ('confirmado', 'parcial') and r.pases_ingresados >= conf then
      motivos := motivos || 'Ya ingresaron todas las personas confirmadas'::text;
    end if;
    sem := case when cardinality(motivos) > 0 then 'amarillo' else 'verde' end;
  end if;

  return json_build_object(
    'uid', r.uid, 'folio', r.folio, 'nombres', r.nombres, 'tipo', r.tipo,
    'pases', r.pases, 'confirmados', conf, 'estado', r.estado,
    'ingresados', r.pases_ingresados, 'disponibles', greatest(disp, 0),
    'activo', r.activo, 'qr_estado', r.qr_estado,
    'observaciones', r.observaciones, 'asistentes', r.asistentes,
    'regalos', r.regalos_entregados, 'regalo_ultimo_en', r.regalo_ultimo_en,
    'semaforo', sem, 'motivos', to_json(motivos),
    'sugerido', greatest(0, least(disp, case when conf > r.pases_ingresados then conf - r.pases_ingresados else disp end))
  );
end $$;
revoke all on function public.resumen_pase(public.invitados) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. FUNCIONES PARA OPERADORES DE ACCESO
-- ---------------------------------------------------------------------
create or replace function public.exigir_operador()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_operador() then raise exception 'No autorizado' using errcode = '42501'; end if;
end $$;

create or replace function public.exigir_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
end $$;

-- Datos de la sesión actual (lo usan acceso.html y el panel)
create or replace function public.mi_rol()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('email', nullif(public.email_actual(), ''), 'rol', public.rol_actual(),
    'nombre', (select nombre from public.roles_usuario where email = public.email_actual()));
$$;

-- Consulta un pase por su token. NO registra ingresos.
-- Solo deja huella cuando el resultado es rojo (accesos rechazados).
create or replace function public.consultar_pase(p_token text, p_dispositivo text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  r public.invitados;
  res json;
  t text := trim(coalesce(p_token, ''));
begin
  perform public.exigir_operador();
  if t !~ '^[A-Za-z0-9_-]{20,64}$' then
    insert into public.accesos (tipo, motivo, origen, usuario_email, usuario_id, dispositivo)
    values ('rechazo', 'invalido', 'qr', public.email_actual(), auth.uid(), left(p_dispositivo, 80));
    return json_build_object('encontrado', false, 'semaforo', 'rojo', 'motivos', json_build_array('Código no válido'));
  end if;

  select * into r from public.invitados where qr_token = t;
  if not found then
    insert into public.accesos (tipo, motivo, origen, usuario_email, usuario_id, dispositivo)
    values ('rechazo', 'invalido', 'qr', public.email_actual(), auth.uid(), left(p_dispositivo, 80));
    return json_build_object('encontrado', false, 'semaforo', 'rojo', 'motivos', json_build_array('Código no reconocido o regenerado'));
  end if;

  res := public.resumen_pase(r);
  if res ->> 'semaforo' = 'rojo' then
    insert into public.accesos (invitado_uid, folio, nombres, tipo, motivo, origen, ingresados_antes, ingresados_despues,
                                usuario_email, usuario_id, dispositivo)
    values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'rechazo',
            case when not r.activo or r.qr_estado = 'cancelado' then 'cancelado' else 'agotado' end,
            'qr', r.pases_ingresados, r.pases_ingresados, public.email_actual(), auth.uid(), left(p_dispositivo, 80));
  end if;
  return (res::jsonb || jsonb_build_object('encontrado', true))::json;
end $$;

-- Búsqueda manual por nombre o folio (sin acentos, sin mayúsculas)
create or replace function public.normalizar(t text)
returns text language sql immutable as $$
  select translate(lower(coalesce(t, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
$$;

create or replace function public.buscar_invitados(p_q text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  q text := public.normalizar(trim(coalesce(p_q, '')));
begin
  perform public.exigir_operador();
  if length(q) < 2 then return '[]'::json; end if;
  return coalesce((
    select json_agg(public.resumen_pase(i) order by i.folio)
    from public.invitados i
    where i.uid in (
      select x.uid from public.invitados x
      where public.normalizar(x.folio) like '%' || q || '%'
         or public.normalizar(array_to_string(x.nombres, ' ')) like '%' || q || '%'
         or public.normalizar(coalesce(x.asistentes, '')) like '%' || q || '%'
      order by x.folio
      limit 25
    )
  ), '[]'::json);
end $$;

-- Registra un ingreso de forma ATÓMICA e IDEMPOTENTE.
--   p_idem: UUID generado por el dispositivo al abrir la confirmación.
--   Si se reintenta (doble clic, red lenta) con la misma clave, devuelve
--   el resultado original sin volver a sumar.
--   SELECT … FOR UPDATE serializa a dos operadores con el mismo pase.
create or replace function public.registrar_ingreso(
  p_uid uuid, p_personas int, p_idem uuid,
  p_origen text default 'qr', p_dispositivo text default null, p_observaciones text default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  r public.invitados;
  a public.accesos;
  disp int;
  motivo text;
begin
  perform public.exigir_operador();
  if p_idem is null then raise exception 'Falta la clave de idempotencia'; end if;
  if p_origen not in ('qr', 'manual') then p_origen := 'manual'; end if;

  -- ¿Ya se procesó esta misma solicitud?
  select * into a from public.accesos where idempotency_key = p_idem;
  if found then
    return json_build_object('ok', a.tipo = 'ingreso', 'repetido', true, 'acceso_id', a.id,
      'personas', a.personas, 'ingresados', a.ingresados_despues, 'motivo', a.motivo, 'hora', a.creado_en);
  end if;

  if p_personas is null or p_personas < 1 then raise exception 'Indica cuántas personas ingresan'; end if;

  select * into r from public.invitados where uid = p_uid for update;
  if not found then raise exception 'Invitado no encontrado'; end if;

  -- Otra solicitud con la misma clave pudo terminar mientras esperábamos el bloqueo
  select * into a from public.accesos where idempotency_key = p_idem;
  if found then
    return json_build_object('ok', a.tipo = 'ingreso', 'repetido', true, 'acceso_id', a.id,
      'personas', a.personas, 'ingresados', a.ingresados_despues, 'motivo', a.motivo, 'hora', a.creado_en);
  end if;

  disp := r.pases - r.pases_ingresados;
  motivo := case
    when not r.activo or r.qr_estado = 'cancelado' then 'cancelado'
    when disp <= 0 then 'agotado'
    when p_personas > disp then 'excede'
  end;

  if motivo is not null then
    insert into public.accesos (invitado_uid, folio, nombres, tipo, personas, ingresados_antes, ingresados_despues,
      motivo, origen, observaciones, usuario_email, usuario_id, dispositivo, idempotency_key)
    values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'rechazo', p_personas, r.pases_ingresados, r.pases_ingresados,
      motivo, p_origen, left(p_observaciones, 500), public.email_actual(), auth.uid(), left(p_dispositivo, 80), p_idem)
    returning * into a;
    return json_build_object('ok', false, 'repetido', false, 'acceso_id', a.id, 'motivo', motivo,
      'ingresados', r.pases_ingresados, 'disponibles', greatest(disp, 0), 'hora', a.creado_en,
      'mensaje', case motivo
        when 'cancelado' then 'El pase está cancelado'
        when 'agotado' then 'Los pases ya fueron utilizados'
        else 'Solo quedan ' || disp || ' lugares disponibles' end);
  end if;

  perform set_config('acceso.rpc', 'on', true);
  update public.invitados set pases_ingresados = pases_ingresados + p_personas where uid = r.uid;
  perform set_config('acceso.rpc', 'off', true);

  insert into public.accesos (invitado_uid, folio, nombres, tipo, personas, ingresados_antes, ingresados_despues,
    origen, observaciones, usuario_email, usuario_id, dispositivo, idempotency_key)
  values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'ingreso', p_personas, r.pases_ingresados,
    r.pases_ingresados + p_personas, p_origen, left(p_observaciones, 500), public.email_actual(), auth.uid(),
    left(p_dispositivo, 80), p_idem)
  returning * into a;

  return json_build_object('ok', true, 'repetido', false, 'acceso_id', a.id, 'personas', p_personas,
    'ingresados', a.ingresados_despues, 'disponibles', r.pases - a.ingresados_despues, 'hora', a.creado_en);
exception when unique_violation then
  -- Respaldo: dos solicitudes idénticas simultáneas; devuelve la que quedó guardada
  select * into a from public.accesos where idempotency_key = p_idem;
  return json_build_object('ok', a.tipo = 'ingreso', 'repetido', true, 'acceso_id', a.id,
    'personas', a.personas, 'ingresados', a.ingresados_despues, 'motivo', a.motivo, 'hora', a.creado_en);
end $$;

create or replace function public.historial_accesos(p_limite int default 50, p_uid uuid default null)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.exigir_operador();
  return coalesce((
    select json_agg(x order by x.creado_en desc) from (
      select id, invitado_uid, folio, nombres, tipo, personas, ingresados_antes, ingresados_despues,
             motivo, origen, observaciones, usuario_email, dispositivo, creado_en
      from public.accesos
      where p_uid is null or invitado_uid = p_uid
      order by creado_en desc
      limit least(greatest(coalesce(p_limite, 50), 1), 500)
    ) x
  ), '[]'::json);
end $$;

-- Lista completa para control manual si se cae internet
create or replace function public.lista_contingencia()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.es_operador() or public.es_regalos()) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return json_build_object('generado', now(), 'invitados', coalesce((
    select json_agg(public.resumen_pase(i) order by i.folio) from public.invitados i where i.activo
  ), '[]'::json));
end $$;

-- ---------------------------------------------------------------------
-- 7. FUNCIONES SOLO PARA ADMINISTRADORES
-- ---------------------------------------------------------------------
-- Corrección de ingresos (queda en accesos y en auditoría con el motivo)
create or replace function public.corregir_acceso(p_uid uuid, p_ingresados int, p_motivo text)
returns json language plpgsql security definer set search_path = public as $$
declare
  r public.invitados;
  a public.accesos;
begin
  perform public.exigir_admin();
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo de la corrección'; end if;
  select * into r from public.invitados where uid = p_uid for update;
  if not found then raise exception 'Invitado no encontrado'; end if;
  if p_ingresados is null or p_ingresados < 0 or p_ingresados > r.pases then
    raise exception 'Los ingresos deben estar entre 0 y %', r.pases;
  end if;

  perform set_config('acceso.rpc', 'on', true);
  perform set_config('acceso.motivo', 'Corrección: ' || left(trim(p_motivo), 300), true);
  update public.invitados set pases_ingresados = p_ingresados where uid = r.uid;
  perform set_config('acceso.rpc', 'off', true);
  perform set_config('acceso.motivo', '', true);

  insert into public.accesos (invitado_uid, folio, nombres, tipo, personas, ingresados_antes, ingresados_despues,
    motivo, origen, observaciones, usuario_email, usuario_id)
  values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'correccion', p_ingresados - r.pases_ingresados,
    r.pases_ingresados, p_ingresados, 'correccion', 'admin', left(trim(p_motivo), 500), public.email_actual(), auth.uid())
  returning * into a;
  return json_build_object('ok', true, 'acceso_id', a.id, 'ingresados', p_ingresados);
end $$;

create or replace function public.cancelar_qr(p_uid uuid, p_motivo text default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.exigir_admin();
  perform set_config('acceso.motivo', coalesce('Cancelación de QR: ' || nullif(trim(p_motivo), ''), 'Cancelación de QR'), true);
  update public.invitados set qr_estado = 'cancelado' where uid = p_uid;
  if not found then raise exception 'Invitado no encontrado'; end if;
  perform set_config('acceso.motivo', '', true);
  return json_build_object('ok', true);
end $$;

create or replace function public.reactivar_qr(p_uid uuid)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.exigir_admin();
  perform set_config('acceso.motivo', 'Reactivación de QR', true);
  update public.invitados set qr_estado = 'activo' where uid = p_uid;
  if not found then raise exception 'Invitado no encontrado'; end if;
  perform set_config('acceso.motivo', '', true);
  return json_build_object('ok', true);
end $$;

-- Genera un token nuevo: el QR anterior deja de funcionar
create or replace function public.regenerar_qr(p_uid uuid)
returns json language plpgsql security definer set search_path = public as $$
declare t text := public.generar_token_qr();
begin
  perform public.exigir_admin();
  perform set_config('acceso.motivo', 'QR regenerado', true);
  update public.invitados set qr_token = t, qr_estado = 'activo' where uid = p_uid;
  if not found then raise exception 'Invitado no encontrado'; end if;
  perform set_config('acceso.motivo', '', true);
  return json_build_object('ok', true, 'qr_token', t);
end $$;

create or replace function public.asignar_rol(p_email text, p_rol text, p_nombre text default null)
returns json language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  perform public.exigir_admin();
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo no válido'; end if;
  if p_rol not in ('admin', 'operador', 'regalos') then raise exception 'Rol no válido'; end if;
  insert into public.roles_usuario (email, rol, nombre, activo) values (e, p_rol, nullif(trim(p_nombre), ''), true)
  on conflict (email) do update set rol = excluded.rol, nombre = coalesce(excluded.nombre, public.roles_usuario.nombre), activo = true;
  insert into public.auditoria (tabla, accion, usuario_email, motivo, cambios)
  values ('roles_usuario', 'asignar', public.email_actual(), null, jsonb_build_object('email', e, 'rol', p_rol));
  return json_build_object('ok', true);
end $$;

create or replace function public.quitar_rol(p_email text)
returns json language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  perform public.exigir_admin();
  if e = public.email_actual() then raise exception 'No puedes quitarte tu propio rol'; end if;
  update public.roles_usuario set activo = false where email = e;
  delete from public.administradores where lower(email) = e;
  insert into public.auditoria (tabla, accion, usuario_email, cambios)
  values ('roles_usuario', 'quitar', public.email_actual(), jsonb_build_object('email', e));
  return json_build_object('ok', true);
end $$;

create or replace function public.listar_roles()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.exigir_admin();
  return coalesce((select json_agg(r order by r.rol, r.email) from (
    select email, rol, nombre, activo, creado_en from public.roles_usuario where activo
  ) r), '[]'::json);
end $$;


-- ---------------------------------------------------------------------
-- 7b. ENTREGA DE REGALOS (mismo QR, NO consume pases de acceso)
-- ---------------------------------------------------------------------
create table if not exists public.regalos (
  id               bigint generated always as identity primary key,
  invitado_uid     uuid references public.invitados(uid) on delete set null,
  folio            text,
  nombres          text,
  tipo             text not null check (tipo in ('entrega', 'correccion')),
  cantidad         int not null default 1,
  total_antes      int,
  total_despues    int,
  descripcion      text,
  origen           text check (origen in ('qr', 'manual', 'admin')),
  usuario_email    text,
  usuario_id       uuid,
  dispositivo      text,
  idempotency_key  uuid unique,
  creado_en        timestamptz not null default now()
);
create index if not exists regalos_creado_idx on public.regalos (creado_en desc);
create index if not exists regalos_invitado_idx on public.regalos (invitado_uid, creado_en desc);
alter table public.regalos enable row level security;
revoke all on public.regalos from anon;
revoke insert, update, delete, truncate on public.regalos from authenticated;
grant select on public.regalos to authenticated;
drop policy if exists "regalos leen entregas" on public.regalos;
create policy "regalos leen entregas" on public.regalos
  for select to authenticated using (public.es_regalos());

create or replace function public.exigir_regalos()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_regalos() then raise exception 'No autorizado' using errcode = '42501'; end if;
end $$;

-- Semáforo de regalos: verde = puede entregar; amarillo = ya entregó antes;
-- rojo = pase cancelado o inexistente. Solo datos necesarios (sin teléfonos).
create or replace function public.resumen_regalo(r public.invitados)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  sem text; motivos text[] := '{}';
begin
  if not r.activo or r.qr_estado = 'cancelado' then
    sem := 'rojo'; motivos := array['Pase cancelado'];
  elsif r.regalos_entregados > 0 then
    sem := 'amarillo';
    motivos := array['Ya registró ' || r.regalos_entregados || ' regalo(s)' ||
      coalesce(' · último a las ' || to_char(r.regalo_ultimo_en at time zone 'America/Mexico_City', 'HH24:MI'), '')];
  else
    sem := 'verde';
  end if;
  if sem <> 'rojo' and r.pases_ingresados = 0 then
    motivos := motivos || 'Aún no registra ingreso al evento'::text;
  end if;
  return json_build_object(
    'uid', r.uid, 'folio', r.folio, 'nombres', r.nombres, 'tipo', r.tipo,
    'pases', r.pases, 'ingresados', r.pases_ingresados, 'activo', r.activo, 'qr_estado', r.qr_estado,
    'regalos', r.regalos_entregados, 'regalo_ultimo_en', r.regalo_ultimo_en,
    'observaciones', r.observaciones, 'semaforo', sem, 'motivos', to_json(motivos)
  );
end $$;
revoke all on function public.resumen_regalo(public.invitados) from public, anon, authenticated;

-- Consulta por QR: NO registra nada
create or replace function public.consultar_regalo(p_token text, p_dispositivo text default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  r public.invitados;
  t text := trim(coalesce(p_token, ''));
begin
  perform public.exigir_regalos();
  if t ~ '^[A-Za-z0-9_-]{20,64}$' then
    select * into r from public.invitados where qr_token = t;
  end if;
  if r.uid is null then
    return json_build_object('encontrado', false, 'semaforo', 'rojo', 'motivos', json_build_array('Código no reconocido o regenerado'));
  end if;
  return (public.resumen_regalo(r)::jsonb || jsonb_build_object('encontrado', true))::json;
end $$;

create or replace function public.buscar_regalos(p_q text)
returns json language plpgsql stable security definer set search_path = public as $$
declare q text := public.normalizar(trim(coalesce(p_q, '')));
begin
  perform public.exigir_regalos();
  if length(q) < 2 then return '[]'::json; end if;
  return coalesce((
    select json_agg(public.resumen_regalo(i) order by i.folio)
    from public.invitados i
    where i.uid in (
      select x.uid from public.invitados x
      where public.normalizar(x.folio) like '%' || q || '%'
         or public.normalizar(array_to_string(x.nombres, ' ')) like '%' || q || '%'
      order by x.folio limit 25)
  ), '[]'::json);
end $$;

-- Registra la entrega de forma atómica e idempotente (no toca pases_ingresados)
create or replace function public.registrar_regalo(
  p_uid uuid, p_idem uuid, p_cantidad int default 1, p_descripcion text default null,
  p_origen text default 'qr', p_dispositivo text default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  r public.invitados;
  g public.regalos;
begin
  perform public.exigir_regalos();
  if p_idem is null then raise exception 'Falta la clave de idempotencia'; end if;
  if p_origen not in ('qr', 'manual') then p_origen := 'manual'; end if;

  select * into g from public.regalos where idempotency_key = p_idem;
  if found then
    return json_build_object('ok', true, 'repetido', true, 'cantidad', g.cantidad, 'total', g.total_despues, 'hora', g.creado_en);
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 20 then raise exception 'La cantidad debe estar entre 1 y 20'; end if;

  select * into r from public.invitados where uid = p_uid for update;
  if not found then raise exception 'Invitado no encontrado'; end if;
  select * into g from public.regalos where idempotency_key = p_idem;
  if found then
    return json_build_object('ok', true, 'repetido', true, 'cantidad', g.cantidad, 'total', g.total_despues, 'hora', g.creado_en);
  end if;
  if not r.activo or r.qr_estado = 'cancelado' then
    return json_build_object('ok', false, 'motivo', 'cancelado', 'mensaje', 'El pase está cancelado');
  end if;
  if r.regalos_entregados + p_cantidad > 100 then raise exception 'Demasiados regalos para un solo pase'; end if;

  perform set_config('acceso.rpc', 'on', true);
  update public.invitados set regalos_entregados = regalos_entregados + p_cantidad, regalo_ultimo_en = now() where uid = r.uid;
  perform set_config('acceso.rpc', 'off', true);

  insert into public.regalos (invitado_uid, folio, nombres, tipo, cantidad, total_antes, total_despues, descripcion,
    origen, usuario_email, usuario_id, dispositivo, idempotency_key)
  values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'entrega', p_cantidad, r.regalos_entregados,
    r.regalos_entregados + p_cantidad, left(nullif(trim(p_descripcion), ''), 200), p_origen,
    public.email_actual(), auth.uid(), left(p_dispositivo, 80), p_idem)
  returning * into g;
  return json_build_object('ok', true, 'repetido', false, 'cantidad', p_cantidad, 'total', g.total_despues, 'hora', g.creado_en);
exception when unique_violation then
  select * into g from public.regalos where idempotency_key = p_idem;
  return json_build_object('ok', true, 'repetido', true, 'cantidad', g.cantidad, 'total', g.total_despues, 'hora', g.creado_en);
end $$;

create or replace function public.historial_regalos(p_limite int default 50, p_uid uuid default null)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.exigir_regalos();
  return coalesce((
    select json_agg(x order by x.creado_en desc) from (
      select id, invitado_uid, folio, nombres, tipo, cantidad, total_antes, total_despues, descripcion,
             origen, usuario_email, dispositivo, creado_en
      from public.regalos
      where p_uid is null or invitado_uid = p_uid
      order by creado_en desc
      limit least(greatest(coalesce(p_limite, 50), 1), 500)
    ) x
  ), '[]'::json);
end $$;

-- Corrección por un administrador (queda en regalos y en auditoría)
create or replace function public.corregir_regalos(p_uid uuid, p_total int, p_motivo text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.invitados;
begin
  perform public.exigir_admin();
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo de la corrección'; end if;
  if p_total is null or p_total < 0 or p_total > 100 then raise exception 'El total debe estar entre 0 y 100'; end if;
  select * into r from public.invitados where uid = p_uid for update;
  if not found then raise exception 'Invitado no encontrado'; end if;
  perform set_config('acceso.rpc', 'on', true);
  perform set_config('acceso.motivo', 'Corrección de regalos: ' || left(trim(p_motivo), 300), true);
  update public.invitados set regalos_entregados = p_total where uid = r.uid;
  perform set_config('acceso.rpc', 'off', true);
  perform set_config('acceso.motivo', '', true);
  insert into public.regalos (invitado_uid, folio, nombres, tipo, cantidad, total_antes, total_despues, descripcion, origen, usuario_email, usuario_id)
  values (r.uid, r.folio, array_to_string(r.nombres, ', '), 'correccion', p_total - r.regalos_entregados,
    r.regalos_entregados, p_total, left(trim(p_motivo), 200), 'admin', public.email_actual(), auth.uid());
  return json_build_object('ok', true, 'total', p_total);
end $$;

-- ---------------------------------------------------------------------
-- 8. FUNCIÓN PÚBLICA: el invitado ve SOLO su propio pase
--    (con el código aleatorio de su enlace personalizado)
-- ---------------------------------------------------------------------
create or replace function public.obtener_pase(p_codigo text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'folio', folio, 'tipo', tipo, 'nombres', nombres, 'pases', pases,
    'confirmados', confirmados, 'estado', estado, 'qr_estado', qr_estado,
    'qr_token', case when qr_estado = 'activo' then qr_token end
  )
  from public.invitados
  where codigo = p_codigo and activo
  limit 1;
$$;

-- ---------------------------------------------------------------------
-- 9. PERMISOS DE LAS FUNCIONES
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.mi_rol()',
    'public.consultar_pase(text, text)',
    'public.buscar_invitados(text)',
    'public.registrar_ingreso(uuid, int, uuid, text, text, text)',
    'public.historial_accesos(int, uuid)',
    'public.lista_contingencia()',
    'public.corregir_acceso(uuid, int, text)',
    'public.cancelar_qr(uuid, text)',
    'public.reactivar_qr(uuid)',
    'public.regenerar_qr(uuid)',
    'public.asignar_rol(text, text, text)',
    'public.quitar_rol(text)',
    'public.listar_roles()',
    'public.consultar_regalo(text, text)',
    'public.buscar_regalos(text)',
    'public.registrar_regalo(uuid, uuid, int, text, text, text)',
    'public.historial_regalos(int, uuid)',
    'public.corregir_regalos(uuid, int, text)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Permisos explícitos (el proyecto no otorga acceso automático a tablas nuevas).
-- RLS sigue decidiendo qué filas ve cada quien.
grant usage on schema public to anon, authenticated;
revoke all on public.invitados from anon;
grant select, insert, update, delete on public.invitados to authenticated;
grant usage, select on sequence public.invitados_folio_seq to authenticated;
grant execute on function public.email_actual() to authenticated;
grant execute on function public.rol_actual() to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.es_operador() to authenticated;
grant execute on function public.es_regalos() to authenticated;
grant execute on function public.generar_token_qr() to authenticated;
grant execute on function public.normalizar(text) to authenticated;

revoke all on function public.obtener_pase(text) from public;
grant execute on function public.obtener_pase(text) to anon, authenticated;
revoke all on function public.exigir_operador() from public, anon;
revoke all on function public.exigir_admin() from public, anon;
revoke all on function public.exigir_regalos() from public, anon;

-- ---------------------------------------------------------------------
-- 10. TIEMPO REAL (dashboard del panel)
-- ---------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.accesos;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.regalos;
exception when duplicate_object then null; end $$;
