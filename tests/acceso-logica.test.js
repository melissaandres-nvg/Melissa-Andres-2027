/* Pruebas de las reglas del control de acceso.
   Ejecuta desde la carpeta del proyecto:  node tests/acceso-logica.test.js */
'use strict';
const assert = require('assert');
const L = require('../js/acceso-logica.js');

let n = 0;
const t = (nombre, fn) => { fn(); n++; console.log('  ok -', nombre); };
const TOK = 'k7Qm2xPa_3vB9-ZtLr4sW1yN';

console.log('Lectura del QR');
t('acepta PREFIJO:token', () => assert.deepStrictEqual(L.leerQR(`MA27:${TOK}`, 'MA27'), { token: TOK }));
t('acepta el token solo', () => assert.deepStrictEqual(L.leerQR(TOK, 'MA27'), { token: TOK }));
t('acepta un enlace con ?t=', () => assert.deepStrictEqual(L.leerQR(`https://x.github.io/b/acceso.html?t=${TOK}`, 'MA27'), { token: TOK }));
t('rechaza otro evento', () => assert.strictEqual(L.leerQR(`XV25:${TOK}`, 'MA27').error, 'otro-evento'));
t('rechaza el pase de muestra', () => assert.strictEqual(L.leerQR('MA27:MUESTRA-SIN-VALIDEZ', 'MA27').error, 'muestra'));
t('rechaza texto corto o con símbolos', () => {
  assert.strictEqual(L.leerQR('MA27:abc', 'MA27').error, 'formato');
  assert.strictEqual(L.leerQR("MA27:' or 1=1 --aaaaaaaaaaaa", 'MA27').error, 'formato');
});
t('rechaza vacío', () => assert.strictEqual(L.leerQR('  ', 'MA27').error, 'vacio'));

console.log('Rango de personas');
t('verde: sugerido = confirmados pendientes', () => {
  const r = L.rangoPersonas({ semaforo: 'verde', disponibles: 4, sugerido: 3 });
  assert.deepStrictEqual(r, { min: 1, max: 4, inicial: 3, puede: true });
});
t('amarillo con 2 disponibles', () => assert.strictEqual(L.rangoPersonas({ semaforo: 'amarillo', disponibles: 2, sugerido: 0 }).inicial, 2));
t('rojo: no se puede registrar', () => assert.strictEqual(L.rangoPersonas({ semaforo: 'rojo', disponibles: 0 }).puede, false));
t('nunca más de los disponibles', () => {
  const r = L.rangoPersonas({ semaforo: 'verde', disponibles: 2, sugerido: 2 });
  assert.strictEqual(L.ajustarPersonas(9, r), 2);
  assert.strictEqual(L.ajustarPersonas(0, r), 1);
  assert.strictEqual(L.ajustarPersonas('x', r), 2);
});

console.log('Mensajes');
t('registro correcto', () => {
  const m = L.mensajeRegistro({ ok: true, personas: 2, disponibles: 2, ingresados: 2 });
  assert.ok(m.ok && /2 personas/.test(m.detalle) && /quedan 2/.test(m.detalle));
});
t('reintento devuelve el registro guardado', () => assert.ok(/ya estaba guardado/.test(L.mensajeRegistro({ ok: true, repetido: true, personas: 1, ingresados: 3 }).titulo)));
t('rechazo por agotado', () => assert.strictEqual(L.mensajeRegistro({ ok: false, motivo: 'agotado' }).ok, false));
t('sin respuesta = no registrado', () => assert.ok(/NO se registró/.test(L.mensajeRegistro(null).detalle)));
t('detecta errores de red', () => {
  assert.ok(L.esErrorDeRed(new TypeError('Failed to fetch')));
  assert.ok(L.esErrorDeRed({ message: 'AbortError: signal is aborted' }));
  assert.ok(!L.esErrorDeRed(new Error('No autorizado')));
});

console.log('Utilidades');
t('uuid v4 único', () => {
  const a = L.uuid(), b = L.uuid();
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notStrictEqual(a, b);
});
t('CSV con BOM, comillas y sin inyección de fórmulas', () => {
  const s = L.csv([{ a: 'Pérez, "Ana"', b: '=HYPERLINK("x")' }], [{ titulo: 'A', valor: 'a' }, { titulo: 'B', valor: 'b' }]);
  assert.ok(s.startsWith('﻿'));
  assert.ok(s.includes('"Pérez, ""Ana"""'));
  assert.ok(s.includes(`"'=HYPERLINK(""x"")"`));
});
t('búsqueda local sin acentos', () => {
  const lista = [{ folio: 'MA-0001', nombres: ['Familia Pérez'] }, { folio: 'MA-0002', nombres: ['Ana López'] }];
  assert.strictEqual(L.buscarLocal(lista, 'perez')[0].folio, 'MA-0001');
  assert.strictEqual(L.buscarLocal(lista, 'ma-0002')[0].folio, 'MA-0002');
  assert.strictEqual(L.buscarLocal(lista, 'a').length, 0);
});
t('ingresos por hora (zona del centro de México)', () => {
  const r = L.porHora([
    { tipo: 'ingreso', personas: 2, creado_en: '2027-01-09T23:10:00Z' },
    { tipo: 'ingreso', personas: 3, creado_en: '2027-01-09T23:50:00Z' },
    { tipo: 'rechazo', personas: 1, creado_en: '2027-01-09T23:55:00Z' },
    { tipo: 'ingreso', personas: 1, creado_en: '2027-01-10T00:05:00Z' }
  ], 'America/Mexico_City');
  assert.deepStrictEqual(r, [{ hora: '17:00', personas: 5 }, { hora: '18:00', personas: 1 }]);
});

console.log('Regalos');
t('semáforo de regalos', () => {
  assert.strictEqual(L.semaforoRegalo('verde').titulo, 'Puede entregar regalo');
  assert.strictEqual(L.semaforoRegalo('x').clase, 'bad');
});
t('rango de regalos: 1 a 20, nada si el pase no es válido', () => {
  assert.deepStrictEqual(L.rangoRegalos({ semaforo: 'amarillo', encontrado: true }), { min: 1, max: 20, inicial: 1, puede: true });
  assert.strictEqual(L.rangoRegalos({ semaforo: 'rojo' }).puede, false);
  assert.strictEqual(L.rangoRegalos({ encontrado: false, semaforo: 'rojo' }).puede, false);
});
t('mensaje de regalo registrado', () => {
  const m = L.mensajeRegalo({ ok: true, cantidad: 2, total: 3 });
  assert.ok(m.ok && /2 regalos · 3 en total/.test(m.detalle));
  assert.ok(/ya estaba guardado/.test(L.mensajeRegalo({ ok: true, repetido: true, cantidad: 1, total: 1 }).titulo));
  assert.strictEqual(L.mensajeRegalo({ ok: false, mensaje: 'El pase está cancelado' }).detalle, 'El pase está cancelado');
});

console.log(`\nTODAS LAS PRUEBAS PASARON (${n})`);
