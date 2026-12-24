/* =====================================================================
   PANEL DE INVITADOS Y PASES
   ---------------------------------------------------------------------
   Modalidad 'local'   → los datos viven en este navegador (localStorage).
                         Exporta invitados.js para publicarlos.
   Modalidad 'supabase'→ los datos viven en Supabase; requiere iniciar
                         sesión con una cuenta autorizada.
   La modalidad se elige en js/config.js → datos.modo
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------- Configuración ---------------- */
  const C = window.CONFIG || {};
  const D = window.INVITADOS || { seccion: {}, tipos: {}, lista: [] };
  const CFG = C.datos || {};
  const SUPA = CFG.modo === 'supabase';
  const CAP = Math.max(0, parseInt(CFG.capacidadEvento, 10) || 0);
  const TIPOS = D.tipos || {};
  const NOVIOS = C.novios || { novia: '', novio: '' };
  const ESTADOS = { pendiente: 'Pendiente', confirmado: 'Confirmado', parcial: 'Parcial', rechazado: 'No asistirá' };
  const LS = { data: 'boda-panel-invitados', base: 'boda-panel-base', msg: 'boda-panel-mensaje' };
  const DEFAULT_MSG = `Hola {nombres}. Con mucho cariño te compartimos nuestra invitación de boda. Hemos reservado {pases} para ti.\n\n{enlace}\n\n${NOVIOS.novia} y ${NOVIOS.novio}`;

  /* ---------------- Utilidades ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const joinNames = (a) => a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`;
  const namesOf = (r) => joinNames(r.nombres || []);
  const tipoName = (k) => (TIPOS[k] && TIPOS[k].participacion) || k;
  const isPadrino = (r) => !!(TIPOS[r.tipo] && TIPOS[r.tipo].padrino);
  const clampInt = (v, min, max, def) => { const n = parseInt(v, 10); return isNaN(n) ? def : Math.min(max, Math.max(min, n)); };
  const pasesTxt = (n) => `${n} ${n === 1 ? 'pase' : 'pases'}`;
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { toast('No se pudo guardar en este navegador'); } }
  };

  // Códigos aleatorios no predecibles (sin caracteres ambiguos: 0/O, 1/l/I)
  const ALPHA = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newCode(len = 8) {
    const a = new Uint32Array(len);
    crypto.getRandomValues(a);
    return Array.from(a, (x) => ALPHA[x % ALPHA.length]).join('');
  }
  function uniqueCode(taken) {
    let c;
    do { c = newCode(); } while (taken.has(c));
    return c;
  }

  /** Normaliza un registro venga de donde venga (archivo, JSON, Supabase). */
  function norm(x) {
    const nombres = (Array.isArray(x.nombres) ? x.nombres : String(x.nombres || '').split('\n'))
      .map((s) => String(s).trim()).filter(Boolean);
    let estado = ESTADOS[x.estado] ? x.estado : 'pendiente';
    const pases = clampInt(x.pases, 1, 50, 1);
    let confirmados = clampInt(x.confirmados, 0, pases, 0);
    if (estado === 'rechazado' || estado === 'pendiente') confirmados = estado === 'rechazado' ? 0 : confirmados;
    return {
      uid: x.uid || null,
      id: String(x.id || x.codigo || '').trim(),
      activo: x.activo !== false,
      tipo: TIPOS[x.tipo] ? x.tipo : 'general',
      nombres,
      pases,
      telefono: String(x.telefono || '').replace(/\D/g, ''),
      saludo: x.saludo || '',
      titulo: x.titulo || '',
      mensaje: x.mensaje || '',
      imagen: x.imagen || '',
      estado,
      confirmados,
      asistentes: x.asistentes || '',
      mensajeNovios: x.mensajeNovios || x.mensaje_novios || '',
      notas: x.notas || '',
      observaciones: x.observaciones || '',
      // Control de acceso (solo en línea; los asigna el servidor)
      folio: x.folio || '',
      qrToken: x.qrToken || x.qr_token || '',
      qrEstado: x.qrEstado || x.qr_estado || 'activo',
      ingresados: Math.max(0, parseInt(x.ingresados ?? x.pases_ingresados, 10) || 0),
      regalos: Math.max(0, parseInt(x.regalos ?? x.regalos_entregados, 10) || 0),
      actualizado: x.actualizado || x.actualizado_en || ''
    };
  }
  /** Asigna códigos a registros sin código o con código repetido. */
  function fixCodes(list) {
    const taken = new Set();
    list.forEach((r) => {
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(r.id) || taken.has(r.id)) r.id = uniqueCode(taken);
      taken.add(r.id);
    });
    return list;
  }

  /* =====================================================================
     ALMACENAMIENTO
     ===================================================================== */
  const LocalStore = {
    async load() {
      let data = null;
      try { data = JSON.parse(ls.get(LS.data) || 'null'); } catch (e) { data = null; }
      if (!Array.isArray(data)) {
        data = fixCodes((D.lista || []).map(norm));   // primera vez: parte de invitados.js
        ls.set(LS.data, JSON.stringify(data));
      }
      return data.map(norm);
    },
    async save(rec, all) {
      const i = all.findIndex((r) => r === rec || (rec._prev && r.id === rec._prev) || r.id === rec.id);
      const clean = norm(rec);
      clean.actualizado = new Date().toISOString();
      if (i >= 0) all[i] = clean; else all.push(clean);
      ls.set(LS.data, JSON.stringify(all));
    },
    async remove(rec, all) {
      const next = all.filter((r) => r.id !== rec.id);
      ls.set(LS.data, JSON.stringify(next));
    },
    async replaceAll(list) { ls.set(LS.data, JSON.stringify(list)); },
    subscribe() {}
  };

  async function makeSupabaseStore() {
    const sbCfg = CFG.supabase || {};
    if (!sbCfg.url || !sbCfg.anonKey) throw new Error('Falta configurar datos.supabase.url y anonKey en js/config.js');
    // Cliente incluido en vendor/ (versión fija 2.45.4); si faltara, se carga la misma versión del CDN
    const createClient = window.supabase && window.supabase.createClient
      ? window.supabase.createClient
      : (await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm')).createClient;
    const sb = createClient(sbCfg.url, sbCfg.anonKey);
    const toDb = (r) => ({
      codigo: r.id, activo: r.activo, tipo: r.tipo, nombres: r.nombres, pases: r.pases,
      telefono: r.telefono || null, saludo: r.saludo || null, titulo: r.titulo || null,
      mensaje: r.mensaje || null, imagen: r.imagen || null, estado: r.estado,
      confirmados: r.confirmados, asistentes: r.asistentes || null,
      mensaje_novios: r.mensajeNovios || null, notas: r.notas || null,
      observaciones: r.observaciones || null
    });
    const fail = (error) => {
      if (!error) return;
      const m = String(error.message || '');
      if (/ingresados_validos/.test(m)) throw new Error('No puedes asignar menos pases que las personas que ya ingresaron');
      throw new Error(m);
    };
    return {
      sb,
      async rpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); fail(error); return data; },
      async session() { const { data } = await sb.auth.getSession(); return data.session; },
      async login(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); fail(error); },
      async logout() { await sb.auth.signOut(); },
      async load() {
        const { data, error } = await sb.from('invitados').select('*').order('creado_en', { ascending: true });
        fail(error);
        return (data || []).map(norm);
      },
      async save(rec) {
        const row = toDb(norm(rec));
        const q = rec.uid ? sb.from('invitados').update(row).eq('uid', rec.uid) : sb.from('invitados').insert(row);
        const { error } = await q; fail(error);
      },
      async remove(rec) { const { error } = await sb.from('invitados').delete().eq('uid', rec.uid); fail(error); },
      async replaceAll(list) {
        // Agrega o actualiza por código; no borra los que no vienen en el archivo.
        const { error } = await sb.from('invitados').upsert(list.map(toDb), { onConflict: 'codigo' }); fail(error);
      },
      subscribe(cb) {
        sb.channel('invitados-panel')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'invitados' }, cb)
          .subscribe();
      }
    };
  }

  /* =====================================================================
     ESTADO Y RENDER
     ===================================================================== */
  let store = null;
  let list = [];
  let editing = null;

  // Lugares que ocupa una invitación: los pases rechazados o no utilizados
  // se liberan y vuelven a quedar disponibles para asignar.
  function ocupa(estado, pases, confirmados) {
    if (estado === 'rechazado') return 0;
    if (estado === 'confirmado' || estado === 'parcial') return Math.min(pases, confirmados);
    return pases;
  }
  const ocupaReg = (r) => ocupa(r.estado, r.pases, r.confirmados);

  function stats() {
    const act = list.filter((r) => r.activo);
    const sum = (arr, f) => arr.reduce((n, r) => n + f(r), 0);
    const asignados = sum(act, (r) => r.pases);
    const confirmados = sum(act.filter((r) => r.estado === 'confirmado' || r.estado === 'parcial'), (r) => r.confirmados);
    const pendientes = sum(act.filter((r) => r.estado === 'pendiente'), (r) => r.pases);
    const rechazados = sum(act.filter((r) => r.estado === 'rechazado'), (r) => r.pases)
      + sum(act.filter((r) => r.estado === 'parcial' || r.estado === 'confirmado'), (r) => r.pases - r.confirmados);
    return {
      registrados: list.length,
      activos: act.length,
      asignados, confirmados, pendientes, rechazados,
      pct: asignados ? Math.round((confirmados / asignados) * 100) : 0,
      padrinos: act.filter(isPadrino).length,
      ocupados: sum(act, ocupaReg),
      liberados: asignados - sum(act, ocupaReg),
      disponibles: CAP - sum(act, ocupaReg)
    };
  }

  function renderKpis() {
    const s = stats();
    const k = (v, l, sub, cls = '') => `<div class="kpi ${cls}"><span class="kpi__v">${v}</span><span class="kpi__l">${l}</span>${sub ? `<span class="kpi__s">${sub}</span>` : ''}</div>`;
    $('#kpis').innerHTML = [
      k(`${s.pct}%`, 'Confirmación', `${s.confirmados} de ${s.asignados} pases`, 'kpi--hero'),
      k(s.registrados, 'Invitaciones', `${s.activos} activas`),
      k(s.asignados, 'Pases asignados'),
      k(s.confirmados, 'Pases confirmados'),
      k(s.pendientes, 'Pases pendientes'),
      k(s.rechazados, 'Pases rechazados', 'Incluye no utilizados'),
      k(s.padrinos, 'Padrinos y madrinas', 'Invitaciones'),
      k(CAP, 'Capacidad del evento'),
      k(s.disponibles, 'Lugares por asignar', s.disponibles < 0 ? 'Capacidad excedida' : (s.liberados > 0 ? `Incluye ${s.liberados} ${s.liberados === 1 ? 'liberado' : 'liberados'} por rechazos` : ''), s.disponibles < 0 ? 'kpi--warn' : '')
    ].join('');
    const pct = (n) => CAP ? `${Math.min(100, (n / CAP) * 100).toFixed(1)}%` : '0%';
    $('#cap-assigned').style.width = pct(s.ocupados);
    $('#cap-confirmed').style.width = pct(s.confirmados);
    $('#cap-text').textContent = CAP
      ? `${s.ocupados} ocupados · ${s.confirmados} confirmados · ${Math.max(0, s.disponibles)} disponibles de ${CAP}${s.liberados > 0 ? ` · ${s.liberados} liberados por rechazos` : ''}`
      : 'Define datos.capacidadEvento en js/config.js';
  }

  function filtered() {
    const q = $('#f-q').value.trim().toLowerCase();
    const t = $('#f-tipo').value, e = $('#f-estado').value;
    return list.filter((r) => {
      if (t && r.tipo !== t) return false;
      if (e === 'inactivo') { if (r.activo) return false; }
      else if (e && (r.estado !== e || !r.activo)) return false;
      if (q && !`${r.id} ${namesOf(r)} ${tipoName(r.tipo)}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderRows() {
    const items = filtered();
    $('#rows').innerHTML = items.map((r) => {
      const badge = r.activo ? `<span class="badge badge--${r.estado}">${ESTADOS[r.estado]}</span>` : '<span class="badge badge--inactivo">Inactivo</span>';
      return `
      <tr class="${r.activo ? '' : 'off'}" data-id="${esc(r.id)}">
        <td class="c-who"><div class="who__n">${esc(namesOf(r))}</div><div class="who__c">${SUPA && r.folio ? `${esc(r.folio)} · ` : ''}${esc(r.id)}</div></td>
        <td class="c-tipo">${esc(tipoName(r.tipo))}</td>
        <td class="num" data-label="Pases">${r.pases}</td>
        <td class="num" data-label="Confirmados">${r.estado === 'pendiente' ? '—' : r.confirmados}</td>
        ${SUPA ? `<td class="num" data-label="Ingresaron">${r.ingresados}</td>` : ''}
        <td class="c-estado">${badge}${SUPA && r.qrEstado === 'cancelado' ? ' <span class="badge badge--inactivo">QR cancelado</span>' : ''}</td>
        <td class="c-acts"><div class="acts">
          <button type="button" class="btn btn--sm" data-act="copy">Copiar enlace</button>
          <a class="btn btn--sm" data-act="wa" href="${esc(waLink(r))}" target="_blank" rel="noopener">WhatsApp</a>
          <button type="button" class="btn btn--sm" data-act="preview">Ver</button>
          ${SUPA ? '<button type="button" class="btn btn--sm" data-act="qr">Pase QR</button><button type="button" class="btn btn--sm" data-act="accesos">Accesos</button>' : ''}
          <button type="button" class="btn btn--sm btn--dark" data-act="edit">Editar</button>
        </div></td>
      </tr>`;
    }).join('');
    $('#empty').hidden = items.length > 0;
    $('#count').textContent = `${items.length} de ${list.length} invitaciones`;
  }

  function renderAll() { renderKpis(); renderRows(); }

  async function reload() {
    try {
      list = await store.load();
      renderAll();
      document.dispatchEvent(new CustomEvent('panel:datos', { detail: { list } }));
    } catch (e) {
      notice(`No se pudieron cargar los invitados: ${e.message}. Si usas Supabase, verifica que tu correo esté en la tabla administradores.`, true);
    }
  }

  /* =====================================================================
     ENLACES Y WHATSAPP
     ===================================================================== */
  const defaultBase = () => /^https?:/.test(location.protocol) ? new URL('../', location.href).href : '';
  function baseUrl() { return (ls.get(LS.base) || defaultBase()).trim(); }
  function link(r) {
    let base = baseUrl();
    if (!base) return `index.html?invitado=${encodeURIComponent(r.id)}`;
    if (!/^https?:\/\//i.test(base)) base = 'https://' + base;
    try {
      const u = new URL(base);
      if (!/\.html?$/i.test(u.pathname) && !u.pathname.endsWith('/')) u.pathname += '/';
      u.search = ''; u.hash = '';
      u.searchParams.set('invitado', r.id);
      return u.href;
    } catch (e) { return `${base}?invitado=${encodeURIComponent(r.id)}`; }
  }
  const msgTpl = () => ls.get(LS.msg) || DEFAULT_MSG;
  function shareText(r) {
    return msgTpl()
      .replace(/\{nombres\}/g, namesOf(r))
      .replace(/\{pases\}/g, pasesTxt(r.pases))
      .replace(/\{participacion\}/g, tipoName(r.tipo))
      .replace(/\{enlace\}/g, link(r));
  }
  const waLink = (r) => `https://wa.me/${r.telefono || ''}?text=${encodeURIComponent(shareText(r))}`;
  const previewSrc = (r) => `../index.html?invitado=${encodeURIComponent(r.id)}${SUPA ? '' : '&vista=panel'}`;

  /* =====================================================================
     EDITOR
     ===================================================================== */
  const dlgEdit = $('#dlg-edit');
  function capHint() {
    const p = clampInt($('#e-pases').value, 1, 50, 1);
    const others = list.filter((r) => r.activo && r !== editing).reduce((n, r) => n + ocupaReg(r), 0);
    const propio = ocupa($('#e-estado').value, p, clampInt($('#e-confirmados').value, 0, 50, 0));
    const left = CAP - others - ($('#e-activo').checked ? propio : 0);
    const h = $('#e-cap-hint');
    h.textContent = CAP ? (left >= 0 ? `Quedarán ${left} lugares por asignar` : `Excede la capacidad por ${-left}`) : '';
    h.classList.toggle('is-warn', left < 0);
  }
  function openEditor(rec) {
    editing = rec || null;
    const r = rec || norm({ tipo: 'general', pases: 1 });
    if (!rec) r.id = uniqueCode(new Set(list.map((x) => x.id)));
    $('#edit-title').textContent = rec ? 'Editar invitado' : 'Nuevo invitado';
    $('#e-nombres').value = r.nombres.join('\n');
    $('#e-tipo').value = r.tipo;
    $('#e-pases').value = r.pases;
    $('#e-codigo').value = r.id;
    $('#e-activo').checked = r.activo;
    $('#e-saludo').value = r.saludo;
    $('#e-telefono').value = r.telefono;
    $('#e-titulo').value = r.titulo;
    $('#e-mensaje').value = r.mensaje;
    $('#e-imagen').value = r.imagen;
    $('#e-estado').value = r.estado;
    $('#e-confirmados').value = r.confirmados;
    $('#e-asistentes').value = r.asistentes;
    $('#e-mnovios').value = r.mensajeNovios;
    $('#e-notas').value = r.notas;
    $('#e-obs').value = r.observaciones;
    $('#e-delete').hidden = !rec;
    $('#e-nombres-err').textContent = '';
    $('#e-conf-err').textContent = '';
    typePlaceholders();
    capHint();
    dlgEdit.showModal();
    $('#e-nombres').focus();
  }
  function typePlaceholders() {
    const t = TIPOS[$('#e-tipo').value] || {};
    $('#e-titulo').placeholder = t.titulo || '';
    $('#e-mensaje').placeholder = t.mensaje || '';
    $('#e-saludo').placeholder = t.saludo || 'Queridos';
  }

  $('#e-tipo').addEventListener('change', typePlaceholders);
  $('#e-pases').addEventListener('input', capHint);
  $('#e-activo').addEventListener('change', capHint);
  dlgEdit.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pstep]');
    if (b) { $('#e-pases').value = clampInt($('#e-pases').value, 1, 50, 1) + parseInt(b.dataset.pstep, 10); $('#e-pases').value = clampInt($('#e-pases').value, 1, 50, 1); capHint(); }
  });
  $('#e-estado').addEventListener('change', () => {
    const st = $('#e-estado').value, p = clampInt($('#e-pases').value, 1, 50, 1);
    if (st === 'rechazado' || st === 'pendiente') $('#e-confirmados').value = 0;
    if (st === 'confirmado') $('#e-confirmados').value = p;
    capHint();
  });
  $('#e-confirmados').addEventListener('input', capHint);
  $('#e-regen').addEventListener('click', () => {
    if (editing && !confirm('El enlace actual de este invitado dejará de funcionar. ¿Generar un código nuevo?')) return;
    $('#e-codigo').value = uniqueCode(new Set(list.map((x) => x.id)));
  });
  $('#e-delete').addEventListener('click', async () => {
    if (!editing) return;
    if (!confirm(`¿Eliminar a ${namesOf(editing)}? Su enlace dejará de funcionar.`)) return;
    try { await store.remove(editing, list); dlgEdit.close(); toast('Invitado eliminado'); await reload(); }
    catch (e) { toast(`Error: ${e.message}`); }
  });

  $('#edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombres = $('#e-nombres').value.split('\n').map((s) => s.trim()).filter(Boolean);
    const pases = clampInt($('#e-pases').value, 1, 50, 1);
    const estado = $('#e-estado').value;
    let confirmados = clampInt($('#e-confirmados').value, 0, 50, 0);
    $('#e-nombres-err').textContent = nombres.length ? '' : 'Escribe al menos un nombre.';
    $('#e-conf-err').textContent = confirmados > pases ? `No puede superar los ${pases} pases asignados.` : '';
    if (!nombres.length || confirmados > pases) return;
    if (estado === 'rechazado' || estado === 'pendiente') confirmados = 0;
    const rec = Object.assign({}, editing || {}, {
      id: $('#e-codigo').value.trim(),
      _prev: editing ? editing.id : null,
      activo: $('#e-activo').checked,
      tipo: $('#e-tipo').value,
      nombres, pases,
      telefono: $('#e-telefono').value,
      saludo: $('#e-saludo').value.trim(),
      titulo: $('#e-titulo').value.trim(),
      mensaje: $('#e-mensaje').value.trim(),
      imagen: $('#e-imagen').value.trim(),
      estado, confirmados,
      asistentes: $('#e-asistentes').value.trim(),
      mensajeNovios: $('#e-mnovios').value.trim(),
      notas: $('#e-notas').value.trim(),
      observaciones: $('#e-obs').value.trim()
    });
    try {
      await store.save(rec, list);
      dlgEdit.close();
      toast(editing ? 'Cambios guardados' : 'Invitado registrado');
      await reload();
    } catch (err) { toast(`Error: ${err.message}`); }
  });

  /* =====================================================================
     ACCIONES DE LA TABLA
     ===================================================================== */
  $('#rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const r = list.find((x) => x.id === b.closest('tr').dataset.id);
    if (!r) return;
    const act = b.dataset.act;
    if (act === 'copy') copy(link(r), 'Enlace copiado');
    if (act === 'edit') openEditor(r);
    if (act === 'preview') { $('#preview').src = previewSrc(r); $('#prev-title').textContent = namesOf(r); $('#dlg-preview').showModal(); }
    if (act === 'wa' && !r.activo) { e.preventDefault(); toast('Activa el enlace antes de compartirlo'); }
  });

  /* =====================================================================
     IMPORTAR / EXPORTAR
     ===================================================================== */
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);

  $('#btn-export-json').addEventListener('click', () => {
    const data = { version: 1, exportado: new Date().toISOString(), boda: `${NOVIOS.novia} & ${NOVIOS.novio}`, invitados: list.map(({ uid, _prev, ...r }) => r) };
    download(`invitados-respaldo-${stamp()}.json`, JSON.stringify(data, null, 2), 'application/json');
  });

  $('#file-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const arr = Array.isArray(json) ? json : (json && Array.isArray(json.invitados) ? json.invitados : null);
      if (!arr) throw new Error('El archivo no contiene una lista de invitados');
      const incoming = fixCodes(arr.map(norm).filter((r) => r.nombres.length));
      const msg = SUPA
        ? `Se agregarán o actualizarán ${incoming.length} invitados (por código). ¿Continuar?`
        : `Se reemplazará la lista actual (${list.length}) por ${incoming.length} invitados del archivo. ¿Continuar?`;
      if (!confirm(msg)) return;
      await store.replaceAll(incoming);
      toast('Importación completa');
      await reload();
    } catch (err) { toast(`No se pudo importar: ${err.message}`); }
  });

  function buildPublicJs() {
    const pub = SUPA ? [] : list.map((r) => {
      const o = { id: r.id, activo: r.activo, tipo: r.tipo, nombres: r.nombres, pases: r.pases };
      ['saludo', 'titulo', 'mensaje', 'imagen'].forEach((k) => { if (r[k]) o[k] = r[k]; });
      return o;
    });
    const data = { seccion: D.seccion || {}, tipos: TIPOS, lista: pub };
    return `/* =====================================================================
   INVITADOS Y PADRINOS · Generado por el panel el ${new Date().toLocaleString('es-MX')}
   ---------------------------------------------------------------------
   Reemplaza js/invitados.js con este archivo y súbelo a tu sitio.
   Este archivo es PÚBLICO: solo contiene los datos necesarios para
   personalizar cada invitación (sin teléfonos, estados ni notas).
   ${SUPA ? 'Modalidad en línea: la lista va vacía a propósito; los invitados\n   se consultan uno por uno desde Supabase.' : 'Para editar, usa el panel (admin/index.html) y vuelve a exportar.'}
   ===================================================================== */

window.INVITADOS = ${JSON.stringify(data, null, 2)};
`;
  }
  $('#btn-export-js').addEventListener('click', () => {
    download('invitados.js', buildPublicJs(), 'text/javascript');
    toast('Archivo invitados.js descargado');
  });

  /* =====================================================================
     AJUSTES
     ===================================================================== */
  const dlgSet = $('#dlg-settings');
  $('#btn-settings').addEventListener('click', () => {
    $('#s-base').value = baseUrl();
    $('#s-msg').value = msgTpl();
    dlgSet.showModal();
  });
  $('#s-reset').addEventListener('click', () => { $('#s-msg').value = DEFAULT_MSG; });
  $('#settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    ls.set(LS.base, $('#s-base').value.trim());
    ls.set(LS.msg, $('#s-msg').value);
    dlgSet.close();
    renderRows();
    toast('Ajustes guardados');
  });

  /* ---------------- Diálogos: cerrar ---------------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
    if (e.target.tagName === 'DIALOG') e.target.close();   // clic fuera
  });
  $('#dlg-preview').addEventListener('close', () => { $('#preview').src = 'about:blank'; });

  /* ---------------- Avisos ---------------- */
  function notice(msg, isError) {
    const n = $('#notice');
    n.textContent = msg;
    n.hidden = !msg;
    n.classList.toggle('is-error', !!isError);
  }
  let toastT = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 2200);
  }
  async function copy(text, okMsg) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
    }
    toast(ok ? okMsg : 'No se pudo copiar');
  }

  /* =====================================================================
     INICIO
     ===================================================================== */
  function fillSelects() {
    const opts = Object.entries(TIPOS).map(([k, t]) => `<option value="${esc(k)}">${esc(t.participacion || k)}</option>`).join('');
    $('#f-tipo').insertAdjacentHTML('beforeend', opts);
    $('#e-tipo').innerHTML = opts;
    const est = Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#f-estado').insertAdjacentHTML('beforeend', est + '<option value="inactivo">Inactivo</option>');
    $('#e-estado').innerHTML = est;
  }

  async function showPanel() {
    $('#login').hidden = true;
    $('#panel').hidden = false;
    document.dispatchEvent(new CustomEvent('panel:listo', { detail: { store, supa: SUPA } }));
    await reload();
    let t = null;
    store.subscribe(() => { clearTimeout(t); t = setTimeout(reload, 400); });
  }

  async function boot() {
    fillSelects();
    ['#f-q', '#f-tipo', '#f-estado'].forEach((s) => $(s).addEventListener('input', renderRows));
    $('#btn-new').addEventListener('click', () => openEditor(null));
    $('#mode').textContent = SUPA ? 'En línea · Supabase' : 'Local · este navegador';
    $('#th-ing').hidden = !SUPA;
    $('#publish-text').textContent = SUPA
      ? 'En línea los cambios se publican al instante. Exporta invitados.js solo si modificas los tipos: la lista irá vacía para no exponer a tus invitados.'
      : 'Los cambios se guardan solo en este navegador. Para que se vean en la invitación pública, descarga invitados.js, reemplaza el archivo js/invitados.js y súbelo a GitHub.';

    if (!SUPA) {
      notice('Modalidad local: los cambios no se reflejan automáticamente en la invitación pública. Exporta invitados.js para publicarlos y guarda un respaldo JSON con frecuencia.');
      store = LocalStore;
      await showPanel();
      return;
    }

    try { store = await makeSupabaseStore(); }
    catch (e) { notice(e.message, true); return; }

    const session = await store.session();
    $('#btn-logout').addEventListener('click', async () => { await store.logout(); location.reload(); });
    if (session) { $('#btn-logout').hidden = false; await showPanel(); return; }

    $('#login').hidden = false;
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#login-err').textContent = '';
      try {
        await store.login($('#login-email').value.trim(), $('#login-pass').value);
        $('#btn-logout').hidden = false;
        await showPanel();
      } catch (err) { $('#login-err').textContent = 'Correo o contraseña incorrectos.'; }
    });
  }

  window.PanelBoda = {
    get list() { return list; },
    get store() { return store; },
    reload, toast, notice, namesOf, tipoName, isPadrino, esc, download, link,
    SUPA, CAP, TIPOS, NOVIOS
  };

  boot();
})();
