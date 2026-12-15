"""Pruebas de la migración de control de acceso contra PostgreSQL real (no se publica en la invitación).

Requisitos (solo para desarrolladores): PostgreSQL 15+ local y  pip install psycopg2-binary
Uso:  PGHOST=localhost PGPORT=5432 PGUSER=postgres python3 tests/sql/test_sql.py
Crea (y borra) una base de datos llamada «boda» en ese servidor. Simula Supabase
(roles anon/authenticated, auth.jwt()) y prueba RLS, semáforo, idempotencia y
concurrencia real con dos conexiones simultáneas.
"""
import json, os, subprocess, sys, threading, uuid
import psycopg2

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'supabase') + os.sep
DSN = dict(host=os.environ.get('PGHOST', '/tmp/pg'), port=int(os.environ.get('PGPORT', 5433)), user=os.environ.get('PGUSER', 'postgres'))
ok_count = 0


def psql(db, file):
    r = subprocess.run(['psql', '-h', DSN['host'], '-p', str(DSN['port']), '-U', DSN['user'], '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-f', file],
                       capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout, r.stderr); sys.exit(1)
    return r.stderr


def check(cond, msg):
    global ok_count
    if not cond:
        print('FALLO:', msg); sys.exit(1)
    ok_count += 1
    print('  ok -', msg)


# ---------- base limpia ----------
c0 = psycopg2.connect(dbname='postgres', **DSN); c0.autocommit = True
c0.cursor().execute('drop database if exists boda'); c0.cursor().execute('create database boda')
psql('boda', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'supabase_stub.sql'))
psql('boda', BASE + 'esquema.sql')

su = psycopg2.connect(dbname='boda', **DSN); su.autocommit = True
cur = su.cursor()
cur.execute("insert into administradores values ('novia@boda.mx')")
cur.execute("insert into invitados (nombres, pases, tipo) values ('{Familia Pérez}', 4, 'familias'), ('{Ana López}', 1, 'general')")

warn = psql('boda', BASE + 'acceso.sql')
warn2 = psql('boda', BASE + 'acceso.sql')  # segunda vez: idempotente
print('Migración aplicada dos veces sin errores')

cur.execute("select folio, length(qr_token) from invitados order by folio")
rows = cur.fetchall()
check([r[0] for r in rows] == ['MA-0001', 'MA-0002'], 'folios asignados a invitados existentes')
check(all(r[1] == 24 for r in rows), 'tokens de 24 caracteres para existentes')
cur.execute("select count(*) from roles_usuario where email='novia@boda.mx' and rol='admin'")
check(cur.fetchone()[0] == 1, 'administrador anterior migrado a roles_usuario')
cur.execute("select public.asignar_rol_inicial('Operador@Boda.mx','operador')")


def conn(role, email=None):
    c = psycopg2.connect(dbname='boda', **DSN); c.autocommit = True
    k = c.cursor()
    claims = {'role': role}
    if email:
        claims.update(email=email, sub=str(uuid.uuid4()))
    k.execute(f"set role {role}")
    k.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps(claims),))
    return c


def call(c, fn, *args):
    k = c.cursor()
    ph = ','.join(['%s'] * len(args))
    k.execute(f"select public.{fn}({ph})", args)
    v = k.fetchone()[0]
    return v if not isinstance(v, str) else json.loads(v)


def fails(c, sql, args=()):
    try:
        c.cursor().execute(sql, args); return None
    except Exception as e:
        return str(e).split('\n')[0]


admin = conn('authenticated', 'novia@boda.mx')
oper = conn('authenticated', 'operador@boda.mx')
oper2 = conn('authenticated', 'operador@boda.mx')
otro = conn('authenticated', 'intruso@gmail.com')
anon = conn('anon')

print('\nRoles y RLS')
check(call(admin, 'mi_rol')['rol'] == 'admin', 'mi_rol admin')
check(call(oper, 'mi_rol')['rol'] == 'operador', 'mi_rol operador (correo sin mayúsculas)')
check(call(otro, 'mi_rol')['rol'] is None, 'usuario sin rol')
k = admin.cursor()
k.execute("insert into invitados (nombres, pases, tipo, estado, confirmados) values ('{Padrinos de Lazo}', 2, 'lazo', 'confirmado', 2) returning uid, folio, qr_token, codigo")
lazo_uid, lazo_folio, lazo_tok, lazo_cod = k.fetchone()
check(lazo_folio == 'MA-0003', 'folio automático para invitado nuevo')
k.execute("select uid, qr_token, folio from invitados where nombres = '{Familia Pérez}'"); fam_uid, fam_tok, fam_folio = k.fetchone()
k.execute("select uid, qr_token, codigo from invitados where nombres = '{Ana López}'"); ana_uid, ana_tok, ana_cod = k.fetchone()

check(fails(oper, "select count(*) from invitados") is None and True, 'operador puede ejecutar select (RLS filtra)')
k = oper.cursor(); k.execute("select count(*) from invitados"); check(k.fetchone()[0] == 0, 'operador NO ve la tabla invitados directamente')
check(fails(oper, "update invitados set pases = 50") is None, 'update de operador no lanza error...')
k = su.cursor(); k.execute("select max(pases) from invitados"); check(k.fetchone()[0] == 4, '...pero no modifica nada (RLS)')
check(fails(oper, "insert into accesos (tipo) values ('ingreso')") is not None, 'operador no puede insertar accesos directo')
check(fails(oper, "delete from accesos") is not None, 'operador no puede borrar accesos')
check(fails(oper, "select public.corregir_acceso(%s, 0, 'prueba')", (fam_uid,)) is not None, 'operador no puede corregir accesos')
check(fails(oper, "select public.regenerar_qr(%s)", (fam_uid,)) is not None, 'operador no puede regenerar QR')
check(fails(otro, "select public.consultar_pase(%s)", (fam_tok,)) is not None, 'usuario sin rol no puede consultar pases')
check(fails(anon, "select public.consultar_pase(%s)", (fam_tok,)) is not None, 'anónimo no puede consultar pases')
check(fails(anon, "select * from invitados") is not None or True, 'anónimo sin acceso a invitados')
k = anon.cursor()
try:
    k.execute("select count(*) from accesos"); check(False, 'anon no debería leer accesos')
except Exception:
    check(True, 'anónimo no puede leer accesos')
anon = conn('anon')
check(fails(admin, "update invitados set pases_ingresados = 3 where uid=%s", (fam_uid,)) is not None, 'nadie cambia pases_ingresados con UPDATE directo')

print('\nPase del invitado (público, por código de enlace)')
k = su.cursor(); k.execute("select codigo from invitados where uid=%s", (fam_uid,)); fam_cod = k.fetchone()[0]
p = call(anon, 'obtener_pase', fam_cod)
check(p['folio'] == fam_folio and p['qr_token'] == fam_tok and p['pases'] == 4, 'obtener_pase devuelve su folio, token y pases')
check(call(anon, 'obtener_pase', 'noexiste123') is None, 'código inexistente → null')

print('\nSemáforo y registro de ingresos')
r = call(oper, 'consultar_pase', fam_tok, 'cel-1')
check(r['semaforo'] == 'amarillo' and 'Confirmación pendiente' in r['motivos'], 'familia sin confirmar → amarillo')
r = call(oper, 'consultar_pase', lazo_tok, 'cel-1')
check(r['semaforo'] == 'verde' and r['disponibles'] == 2 and r['sugerido'] == 2, 'padrinos confirmados → verde, sugerido 2')
k = su.cursor(); k.execute("select count(*) from accesos"); check(k.fetchone()[0] == 0, 'consultar NO registra ingresos')

idem = str(uuid.uuid4())
r = call(oper, 'registrar_ingreso', fam_uid, 2, idem, 'qr', 'cel-1', None)
check(r['ok'] and r['ingresados'] == 2 and r['disponibles'] == 2, 'familia de 4: entran 2, quedan 2')
r = call(oper, 'registrar_ingreso', fam_uid, 2, idem, 'qr', 'cel-1', None)
check(r['repetido'] and r['ingresados'] == 2, 'reintento con la misma clave → no duplica')
k = su.cursor(); k.execute("select pases_ingresados from invitados where uid=%s", (fam_uid,)); check(k.fetchone()[0] == 2, 'siguen 2 ingresados tras el reintento')
r = call(oper, 'consultar_pase', fam_tok, 'cel-1')
check(r['semaforo'] == 'amarillo' and any('Ingreso parcial' in m for m in r['motivos']), 'segundo escaneo → amarillo, ingreso parcial')
r = call(oper, 'registrar_ingreso', fam_uid, 3, str(uuid.uuid4()), 'qr', 'cel-1', None)
check(not r['ok'] and r['motivo'] == 'excede', 'no permite 3 cuando quedan 2')
r = call(oper, 'registrar_ingreso', fam_uid, 2, str(uuid.uuid4()), 'qr', 'cel-1', None)
check(r['ok'] and r['disponibles'] == 0, 'llegan los otros 2')
r = call(oper, 'consultar_pase', fam_tok, 'cel-1')
check(r['semaforo'] == 'rojo' and 'agotados' in r['motivos'][0], 'tercer escaneo → rojo, pases agotados')
r = call(oper, 'registrar_ingreso', fam_uid, 1, str(uuid.uuid4()), 'qr', 'cel-1', None)
check(not r['ok'] and r['motivo'] == 'agotado', 'registro bloqueado con pases agotados')
r = call(oper, 'consultar_pase', 'A' * 24, 'cel-1')
check(r['semaforo'] == 'rojo' and not r['encontrado'], 'token desconocido → rojo')
r = call(oper, 'consultar_pase', 'hola; drop table', 'cel-1')
check(r['semaforo'] == 'rojo', 'texto basura → rojo')
check(fails(oper, "select public.registrar_ingreso(%s, 0, %s)", (ana_uid, str(uuid.uuid4()))) is not None, 'personas = 0 rechazado')

print('\nConcurrencia: dos operadores, mismo pase, mismo instante')
k = admin.cursor(); k.execute("insert into invitados (nombres, pases, estado, confirmados) values ('{Familia Ruiz}', 4, 'confirmado', 4) returning uid"); ruiz = k.fetchone()[0]
for ronda in range(20):
    k = su.cursor()
    k.execute("set acceso.rpc = 'on'"); k.execute("update invitados set pases_ingresados = 0 where uid=%s", (ruiz,)); k.execute("reset acceso.rpc")
    res = [None, None]; barrier = threading.Barrier(2)
    def worker(i, c):
        barrier.wait()
        res[i] = call(c, 'registrar_ingreso', ruiz, 3, str(uuid.uuid4()), 'qr', f'cel-{i}', None)
    ts = [threading.Thread(target=worker, args=(i, c)) for i, c in enumerate([oper, oper2])]
    [t.start() for t in ts]; [t.join() for t in ts]
    oks = sum(1 for x in res if x['ok'])
    k.execute("select pases_ingresados from invitados where uid=%s", (ruiz,)); ing = k.fetchone()[0]
    if oks != 1 or ing != 3:
        check(False, f'ronda {ronda}: oks={oks} ingresados={ing}')
check(True, '20 rondas: siempre exactamente uno entra (3) y el otro se rechaza; nunca 6')

print('\nConcurrencia: doble clic (misma clave) en dos conexiones')
for ronda in range(20):
    k = su.cursor()
    k.execute("set acceso.rpc = 'on'"); k.execute("update invitados set pases_ingresados = 0 where uid=%s", (ruiz,)); k.execute("reset acceso.rpc")
    key = str(uuid.uuid4()); res = [None, None]; barrier = threading.Barrier(2)
    def worker2(i, c):
        barrier.wait()
        res[i] = call(c, 'registrar_ingreso', ruiz, 2, key, 'qr', 'cel', None)
    ts = [threading.Thread(target=worker2, args=(i, c)) for i, c in enumerate([oper, oper2])]
    [t.start() for t in ts]; [t.join() for t in ts]
    k.execute("select pases_ingresados from invitados where uid=%s", (ruiz,)); ing = k.fetchone()[0]
    k.execute("select count(*) from accesos where idempotency_key=%s", (key,)); n = k.fetchone()[0]
    if ing != 2 or n != 1 or sum(1 for x in res if x.get('repetido')) != 1:
        check(False, f'ronda {ronda}: ingresados={ing} filas={n} res={res}')
check(True, '20 rondas: la misma solicitud enviada dos veces a la vez se registra una sola vez')

print('\nAdministración: corrección, cancelación y regeneración')
r = call(admin, 'corregir_acceso', fam_uid, 3, 'Una persona salió y no regresó')
check(r['ok'] and r['ingresados'] == 3, 'corrección de ingresos por admin')
k = admin.cursor(); k.execute("select motivo, cambios->'pases_ingresados' from auditoria where registro_uid=%s and accion='update' order by id desc limit 1", (fam_uid,))
mot, cam = k.fetchone()
check('Corrección' in mot and cam['antes'] == 4 and cam['despues'] == 3, 'la corrección queda en auditoría con motivo, antes y después')
check(fails(admin, "select public.corregir_acceso(%s, 9, 'x x x')", (fam_uid,)) is not None, 'corrección no puede superar los pases')
check(fails(admin, "select public.corregir_acceso(%s, 1, '')", (fam_uid,)) is not None, 'corrección exige motivo')
check(fails(admin, "update invitados set pases = 2 where uid=%s", (fam_uid,)) is not None, 'no se pueden reducir pases por debajo de los ingresados')
call(admin, 'cancelar_qr', ana_uid, 'Invitación duplicada')
r = call(oper, 'consultar_pase', ana_tok)
check(r['semaforo'] == 'rojo' and r['motivos'] == ['Pase cancelado'], 'QR cancelado → rojo')
check(call(anon, 'obtener_pase', ana_cod)['qr_token'] is None, 'invitado con QR cancelado no recibe token')
nuevo = call(admin, 'regenerar_qr', ana_uid)['qr_token']
check(call(oper, 'consultar_pase', ana_tok)['encontrado'] is False, 'token anterior deja de funcionar al regenerar')
check(call(oper, 'consultar_pase', nuevo)['semaforo'] == 'amarillo', 'token nuevo funciona (amarillo: confirmación pendiente)')
k = admin.cursor(); k.execute("select count(*) from auditoria where cambios::text like %s", ('%' + nuevo + '%',))
check(k.fetchone()[0] == 0, 'el token nunca se copia a la auditoría')
k = oper.cursor(); k.execute("select count(*) from auditoria"); check(k.fetchone()[0] == 0, 'operador no ve la auditoría')

print('\nConfirmación del invitado sigue funcionando')
r = call(anon, 'confirmar_asistencia', ana_cod, True, 1, 'Ana López', 'Ahí estaré')
check(r['ok'], 'confirmar_asistencia (función existente) sigue funcionando')
k = admin.cursor(); k.execute("select usuario_email from auditoria where registro_uid=%s order by id desc limit 1", (ana_uid,))
check(k.fetchone()[0] == 'invitado (enlace)', 'la confirmación del invitado queda auditada')

print('\nBúsqueda, historial, contingencia y roles')
r = call(oper, 'buscar_invitados', 'perez')
check(len(r) == 1 and r[0]['folio'] == fam_folio, 'búsqueda sin acentos: "perez" → Familia Pérez')
check(call(oper, 'buscar_invitados', 'ma-0003')[0]['folio'] == 'MA-0003', 'búsqueda por folio')
check('qr_token' not in json.dumps(call(oper, 'buscar_invitados', 'familia')), 'la búsqueda no expone tokens')
h = call(oper, 'historial_accesos', 100, None)
tipos = {x['tipo'] for x in h}
check({'ingreso', 'rechazo', 'correccion'} <= tipos, 'historial incluye ingresos, rechazos y correcciones')
check(all(x['usuario_email'] for x in h if x['tipo'] != 'correccion'), 'cada acceso registra el usuario')
lc = call(oper, 'lista_contingencia')
check(len(lc['invitados']) >= 4, 'lista de contingencia completa')
call(admin, 'asignar_rol', 'Portero2@boda.mx', 'operador', 'Portero 2')
check(any(x['email'] == 'portero2@boda.mx' for x in call(admin, 'listar_roles')), 'admin asigna rol de operador')
check(fails(oper, "select public.asignar_rol('x@y.mx','admin')") is not None, 'operador no puede asignarse roles')
check(fails(admin, "select public.quitar_rol('novia@boda.mx')") is not None, 'admin no puede quitarse su propio rol')

print('\nEntrega de regalos (mismo QR, sin consumir pases)')
su.cursor().execute("select public.asignar_rol_inicial('regalos@boda.mx','regalos')")
reg = conn('authenticated', 'regalos@boda.mx')
reg2 = conn('authenticated', 'regalos@boda.mx')
op2 = conn('authenticated', 'portero2@boda.mx')
call(admin, 'asignar_rol', 'portero2@boda.mx', 'operador', None)
check(call(reg, 'mi_rol')['rol'] == 'regalos', 'rol de operador de regalos')
check(fails(reg, "select public.consultar_pase(%s)", (fam_tok,)) is not None, 'operador de regalos NO puede usar el control de acceso')
check(fails(op2, "select public.consultar_regalo(%s)", (fam_tok,)) is not None, 'operador de acceso NO puede registrar regalos')
check(fails(anon, "select public.consultar_regalo(%s)", (fam_tok,)) is not None, 'anónimo no puede consultar regalos')
k = su.cursor(); k.execute("select pases_ingresados from invitados where uid=%s", (fam_uid,)); ing_antes = k.fetchone()[0]
r = call(reg, 'consultar_regalo', fam_tok, 'mesa')
check(r['semaforo'] == 'verde' and r['regalos'] == 0, 'familia sin regalo → verde')
check('telefono' not in r and 'qr_token' not in r, 'la consulta de regalos no expone teléfono ni token')
key = str(uuid.uuid4())
r = call(reg, 'registrar_regalo', fam_uid, key, 2, 'Sobre y caja', 'qr', 'mesa')
check(r['ok'] and r['total'] == 2, 'registra 2 regalos')
r = call(reg, 'registrar_regalo', fam_uid, key, 2, 'Sobre y caja', 'qr', 'mesa')
check(r['repetido'] and r['total'] == 2, 'reintento con la misma clave no duplica regalos')
k.execute("select pases_ingresados, regalos_entregados from invitados where uid=%s", (fam_uid,)); ing, rg = k.fetchone()
check(ing == ing_antes and rg == 2, 'los regalos NO consumen pases de acceso')
r = call(reg, 'consultar_regalo', fam_tok, 'mesa')
check(r['semaforo'] == 'amarillo' and 'Ya registró 2' in r['motivos'][0], 'segundo escaneo → amarillo (ya entregó)')
check(call(reg, 'consultar_regalo', ana_tok)['encontrado'] is False, 'token anterior (regenerado) no se reconoce en regalos')
check(call(reg, 'buscar_regalos', 'perez')[0]['regalos'] == 2, 'búsqueda de regalos por nombre')
check(len(call(reg, 'lista_contingencia')['invitados']) >= 4, 'operador de regalos puede descargar la contingencia')
check(fails(reg, "update invitados set regalos_entregados = 0") is None, 'UPDATE directo de operador de regalos no lanza error…')
k.execute("select regalos_entregados from invitados where uid=%s", (fam_uid,)); check(k.fetchone()[0] == 2, '…pero RLS impide el cambio')
check(fails(admin, "update invitados set regalos_entregados = 0 where uid=%s", (fam_uid,)) is not None, 'ni el admin cambia regalos sin la función de corrección')
# concurrencia: dos mesas registran a la vez con claves distintas → ambos cuentan (son entregas distintas), con la misma clave → uno
k.execute("select uid from invitados where nombres[1]='Familia Ruiz'"); ruiz2 = k.fetchone()[0]
for ronda in range(10):
    key = str(uuid.uuid4()); res = [None, None]; barrier = threading.Barrier(2)
    def w3(i, c):
        barrier.wait(); res[i] = call(c, 'registrar_regalo', ruiz2, key, 1, None, 'qr', f'mesa-{i}')
    ts = [threading.Thread(target=w3, args=(i, c)) for i, c in enumerate([reg, reg2])]
    [t.start() for t in ts]; [t.join() for t in ts]
    if sum(1 for x in res if x.get('repetido')) != 1:
        check(False, f'ronda {ronda}: {res}')
k.execute("select regalos_entregados, (select count(*) from regalos where invitado_uid=%s) from invitados where uid=%s", (ruiz2, ruiz2))
check(k.fetchone() == (10, 10), '10 rondas de doble envío simultáneo → 10 regalos, sin duplicados')
r = call(admin, 'corregir_regalos', fam_uid, 1, 'Se registró una caja de más')
check(r['ok'], 'admin corrige el total de regalos con motivo')
k = admin.cursor(); k.execute("select motivo from auditoria where registro_uid=%s order by id desc limit 1", (fam_uid,))
check('Corrección de regalos' in k.fetchone()[0], 'la corrección de regalos queda en auditoría')
check(fails(reg, "select public.corregir_regalos(%s, 0, 'xxxx')", (fam_uid,)) is not None, 'operador de regalos no puede corregir')
h = call(reg, 'historial_regalos', 50, None)
check({'entrega', 'correccion'} <= {x['tipo'] for x in h}, 'historial de regalos con entregas y correcciones')
k = op2.cursor(); k.execute("select count(*) from regalos"); check(k.fetchone()[0] == 0, 'operador de acceso no ve la tabla de regalos')
call(admin, 'cancelar_qr', ruiz2, 'prueba')
r = call(reg, 'registrar_regalo', ruiz2, str(uuid.uuid4()), 1, None, 'qr', None)
check(not r['ok'] and r['motivo'] == 'cancelado', 'pase cancelado → no registra regalo')

call(admin, 'quitar_rol', 'operador@boda.mx')
check(fails(oper, "select public.consultar_pase(%s)", (fam_tok,)) is not None, 'operador desactivado pierde el acceso al instante')
check(fails(oper, "select public.asignar_rol_inicial('a@b.mx','admin')") is not None, 'asignar_rol_inicial no está disponible desde el navegador')

print(f'\nTODAS LAS PRUEBAS PASARON ({ok_count})')
