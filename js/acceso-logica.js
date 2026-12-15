/* =====================================================================
   CONTROL DE ACCESO · Reglas compartidas (sin interfaz)
   Las usan acceso.html y el panel. Se prueban con node (tests/).
   Las validaciones definitivas las hace SIEMPRE el servidor (Supabase);
   aquí solo se interpreta la respuesta para mostrarla.
   ===================================================================== */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.AccesoLogica = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

  /**
   * Extrae el token de lo que leyó la cámara.
   * Acepta "PREFIJO:token", el token solo o un enlace con ?t= / #t=.
   * Devuelve { token } o { error }.
   */
  function leerQR(texto, prefijo) {
    let t = String(texto || '').trim();
    if (!t) return { error: 'vacio' };
    if (/^https?:\/\//i.test(t)) {
      try {
        const u = new URL(t);
        t = u.searchParams.get('t') || new URLSearchParams(u.hash.replace(/^#/, '')).get('t') || '';
      } catch (e) { return { error: 'formato' }; }
    } else if (t.includes(':')) {
      const i = t.indexOf(':');
      const pre = t.slice(0, i);
      if (prefijo && pre !== prefijo) return { error: 'otro-evento', prefijo: pre };
      t = t.slice(i + 1);
    }
    if (/^MUESTRA/i.test(t)) return { error: 'muestra' };
    if (!TOKEN.test(t)) return { error: 'formato' };
    return { token: t };
  }

  const SEMAFORO = {
    verde: { clase: 'ok', titulo: 'Acceso válido', icono: '✓', sonido: 'ok' },
    amarillo: { clase: 'warn', titulo: 'Revisar antes de pasar', icono: '!', sonido: 'warn' },
    rojo: { clase: 'bad', titulo: 'Acceso denegado', icono: '✕', sonido: 'bad' }
  };
  const semaforo = (s) => SEMAFORO[s] || SEMAFORO.rojo;

  /** Mensaje para errores de lectura del QR (antes de consultar al servidor). */
  function mensajeLectura(err) {
    return ({
      'otro-evento': 'Este código no pertenece a esta boda',
      muestra: 'Es un pase de MUESTRA, no tiene validez',
      formato: 'Código QR no reconocido',
      vacio: 'No se leyó ningún código'
    })[err] || 'Código QR no reconocido';
  }

  /** Rango permitido de personas para un pase (lo confirma el servidor). */
  function rangoPersonas(p) {
    const disp = Math.max(0, parseInt(p && p.disponibles, 10) || 0);
    const sug = Math.max(0, parseInt(p && p.sugerido, 10) || 0);
    if (!p || p.semaforo === 'rojo' || disp === 0) return { min: 0, max: 0, inicial: 0, puede: false };
    return { min: 1, max: disp, inicial: Math.min(disp, Math.max(1, sug || disp)), puede: true };
  }
  const ajustarPersonas = (n, rango) => {
    const v = parseInt(n, 10);
    if (!rango.puede) return 0;
    return Math.min(rango.max, Math.max(rango.min, isNaN(v) ? rango.inicial : v));
  };

  /** Texto del resultado de registrar_ingreso. */
  function mensajeRegistro(r) {
    if (!r) return { ok: false, titulo: 'Sin respuesta del servidor', detalle: 'El ingreso NO se registró. Intenta de nuevo.' };
    if (r.ok) {
      const p = r.personas;
      return {
        ok: true,
        titulo: `Ingreso registrado${r.repetido ? ' (ya estaba guardado)' : ''}`,
        detalle: `${p} ${p === 1 ? 'persona' : 'personas'} · ${r.disponibles != null ? `quedan ${r.disponibles} ${r.disponibles === 1 ? 'lugar' : 'lugares'}` : `${r.ingresados} en total`}`
      };
    }
    return {
      ok: false,
      titulo: 'Ingreso rechazado',
      detalle: r.mensaje || ({ agotado: 'Los pases ya fueron utilizados', cancelado: 'El pase está cancelado', excede: 'No hay lugares suficientes' })[r.motivo] || 'El servidor rechazó el ingreso'
    };
  }

  /** ¿El error parece de red (sin conexión / tiempo agotado)? */
  function esErrorDeRed(e) {
    const m = String((e && (e.message || e.details)) || e || '').toLowerCase();
    return /failed to fetch|networkerror|network request failed|load failed|timeout|tardó|abort|fetch/.test(m);
  }

  /** UUID v4 para idempotencia. */
  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    (typeof crypto !== 'undefined' ? crypto : require('crypto').webcrypto).getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /** CSV compatible con Excel (BOM, ; opcional) y sin inyección de fórmulas. */
  function csv(filas, columnas, sep = ',') {
    const celda = (v) => {
      let s = v == null ? '' : Array.isArray(v) ? v.join(' / ') : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return /["\n\r,;]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = columnas.map((c) => celda(c.titulo)).join(sep);
    const body = filas.map((f) => columnas.map((c) => celda(typeof c.valor === 'function' ? c.valor(f) : f[c.valor])).join(sep));
    return '﻿' + [head].concat(body).join('\r\n');
  }

  /** Normaliza texto para búsquedas locales (sin acentos ni mayúsculas). */
  const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /** Búsqueda en la lista de contingencia guardada (sin conexión). */
  function buscarLocal(lista, q) {
    const n = normalizar(q).trim();
    if (n.length < 2) return [];
    return (lista || []).filter((p) => normalizar(`${p.folio} ${(p.nombres || []).join(' ')} ${p.asistentes || ''}`).includes(n)).slice(0, 25);
  }

  /* ---------------- Entrega de regalos (no consume pases) ---------------- */
  const SEMAFORO_REGALO = {
    verde: { clase: 'ok', titulo: 'Puede entregar regalo', icono: '✓', sonido: 'ok' },
    amarillo: { clase: 'warn', titulo: 'Ya entregó regalo · revisar', icono: '!', sonido: 'warn' },
    rojo: { clase: 'bad', titulo: 'Pase no válido', icono: '✕', sonido: 'bad' }
  };
  const semaforoRegalo = (s) => SEMAFORO_REGALO[s] || SEMAFORO_REGALO.rojo;
  /** 1 a 20 regalos por registro; con pase cancelado o inexistente no se registra. */
  function rangoRegalos(p) {
    if (!p || p.encontrado === false || p.semaforo === 'rojo') return { min: 0, max: 0, inicial: 0, puede: false };
    return { min: 1, max: 20, inicial: 1, puede: true };
  }
  function mensajeRegalo(r) {
    if (!r) return { ok: false, titulo: 'Sin respuesta del servidor', detalle: 'La entrega NO se registró. Intenta de nuevo.' };
    if (r.ok) {
      return {
        ok: true,
        titulo: `Regalo registrado${r.repetido ? ' (ya estaba guardado)' : ''}`,
        detalle: `${r.cantidad} ${r.cantidad === 1 ? 'regalo' : 'regalos'} · ${r.total} en total para este pase`
      };
    }
    return { ok: false, titulo: 'Entrega rechazada', detalle: r.mensaje || 'El servidor rechazó la entrega' };
  }

  /** Ingresos por hora (para la gráfica del panel). */
  function porHora(accesos, zona) {
    const fmt = new Intl.DateTimeFormat('es-MX', { timeZone: zona || 'America/Mexico_City', hour: '2-digit', hourCycle: 'h23' });
    const m = new Map();
    (accesos || []).forEach((a) => {
      if (a.tipo !== 'ingreso') return;
      const h = fmt.format(new Date(a.creado_en));
      m.set(h, (m.get(h) || 0) + (a.personas || 0));
    });
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([hora, personas]) => ({ hora: `${hora}:00`, personas }));
  }

  return { leerQR, semaforo, mensajeLectura, rangoPersonas, ajustarPersonas, mensajeRegistro, esErrorDeRed, uuid, csv, normalizar, buscarLocal, porHora, semaforoRegalo, rangoRegalos, mensajeRegalo };
});
