/* =====================================================================
   PANEL · CONTROL DE ACCESO (solo modalidad en línea)
   ---------------------------------------------------------------------
   - Dashboard en tiempo real (Supabase Realtime): capacidad, asignados,
     confirmados, ingresados, pendientes, % de asistencia, familias y
     padrinos que ya llegaron, rechazos, últimos accesos y gráfica por hora.
   - Pase QR de cada invitado: ver, descargar, cancelar, reactivar o
     regenerar.
   - Corrección de ingresos con motivo (queda en auditoría).
   - Usuarios y roles, auditoría y exportación a CSV.
   Depende de admin.js (window.PanelBoda). No necesitas editarlo.
   ===================================================================== */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const C = window.CONFIG || {};
  const L = window.AccesoLogica;
  const TZ = C.zonaHoraria || 'America/Mexico_City';
  const P = () => window.PanelBoda;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hora = (d) => new Intl.DateTimeFormat('es-MX', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
  const fechaHora = (d) => new Intl.DateTimeFormat('es-MX', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
  const esFamilia = (r) => /famil/i.test(r.tipo);

  let store = null, accesos = [], regalos = [], listo = false, vivo = false;

  /* =====================================================================
     DATOS
     ===================================================================== */
  async function cargarAccesos() {
    const { data, error } = await store.sb.from('accesos').select('*').order('creado_en', { ascending: false }).limit(5000);
    if (error) throw new Error(error.message);
    accesos = data || [];
    const r2 = await store.sb.from('regalos').select('*').order('creado_en', { ascending: false }).limit(5000);
    regalos = r2.error ? [] : (r2.data || []);   // si aún no existe la tabla, el panel sigue funcionando
  }

  function indicadores() {
    const list = P().list.filter((r) => r.activo);
    const sum = (arr, f) => arr.reduce((n, r) => n + f(r), 0);
    const confirmadas = list.filter((r) => r.estado === 'confirmado' || r.estado === 'parcial');
    const asignados = sum(list, (r) => r.pases);
    const confirmados = sum(confirmadas, (r) => r.confirmados);
    const ingresados = sum(list, (r) => r.ingresados);
    // Pendientes de llegar: personas confirmadas que aún no ingresan
    const pendientes = sum(confirmadas, (r) => Math.max(0, r.confirmados - r.ingresados));
    const fam = list.filter(esFamilia), pad = list.filter(P().isPadrino);
    const conRegalo = list.filter((r) => r.regalos > 0);
    return {
      invitaciones: list.length, personasRegistradas: sum(list, (r) => r.nombres.length),
      regalosInv: conRegalo.length, regalosTotal: sum(list, (r) => r.regalos),
      regalosPendientes: list.length - conRegalo.length,
      capacidad: P().CAP, asignados, confirmados, ingresados, pendientes,
      asistencia: confirmados ? Math.round((ingresados / confirmados) * 100) : 0,
      familias: `${fam.filter((r) => r.ingresados > 0).length} / ${fam.length}`,
      padrinos: `${pad.filter((r) => r.ingresados > 0).length} / ${pad.length}`,
      rechazos: accesos.filter((a) => a.tipo === 'rechazo').length
    };
  }

  /* =====================================================================
     DASHBOARD
     ===================================================================== */
  function pintar() {
    if (!listo) return;
    const s = indicadores();
    const k = (v, l, sub, cls = '') => `<div class="kpi ${cls}"><span class="kpi__v">${esc(v)}</span><span class="kpi__l">${esc(l)}</span>${sub ? `<span class="kpi__s">${esc(sub)}</span>` : ''}</div>`;
    $('#dash-kpis').innerHTML = [
      k(s.ingresados, 'Personas ingresadas', `${s.asistencia}% de los confirmados`, 'kpi--hero'),
      k(s.invitaciones, 'Invitados registrados', 'Invitaciones activas'),
      k(s.capacidad, 'Capacidad total'),
      k(s.asignados, 'Pases asignados'),
      k(s.confirmados, 'Pases confirmados'),
      k(s.pendientes, 'Pendientes de llegar', 'Confirmados sin ingresar'),
      k(`${s.asistencia}%`, 'Asistencia'),
      k(s.familias, 'Familias que ingresaron'),
      k(s.padrinos, 'Padrinos que ingresaron'),
      k(s.rechazos, 'Accesos rechazados', '', s.rechazos ? 'kpi--warn' : ''),
      k(s.regalosInv, 'Regalos entregados', `${s.regalosTotal} ${s.regalosTotal === 1 ? 'regalo' : 'regalos'} en total`),
      k(s.regalosPendientes, 'Regalos pendientes', 'Invitaciones sin regalo registrado')
    ].join('');
    grafica();
    $('#dash-feed').innerHTML = movimientos().slice(0, 15).map(filaMovimiento).join('') || '<li class="hint">Aún no hay movimientos registrados.</li>';
  }

  const etiqueta = { ingreso: 'Ingreso', rechazo: 'Rechazo', correccion: 'Corrección' };
  const motivoTxt = { invalido: 'código no válido', cancelado: 'pase cancelado', agotado: 'pases agotados', excede: 'excedía los lugares' };
  function filaAcceso(a) {
    const det = a.tipo === 'ingreso' ? `${a.personas} ${a.personas === 1 ? 'persona' : 'personas'} (total ${a.ingresados_despues})`
      : a.tipo === 'correccion' ? `de ${a.ingresados_antes} a ${a.ingresados_despues} · ${a.observaciones || ''}`
      : (motivoTxt[a.motivo] || a.motivo || '');
    return `<li class="feed__i"><span class="feed__t">${esc(hora(a.creado_en))}</span>
      <span class="feed__b"><strong>${esc(a.nombres || 'Código no reconocido')}</strong><br><span class="hint">${esc([a.folio, det, a.usuario_email].filter(Boolean).join(' · '))}</span></span>
      <span class="tag tag--${esc(a.tipo)}">${esc(etiqueta[a.tipo] || a.tipo)}</span></li>`;
  }

  // Accesos y regalos en una sola línea de tiempo
  function movimientos() {
    return accesos.map((a) => Object.assign({ _clase: 'acceso' }, a))
      .concat(regalos.map((g) => Object.assign({ _clase: 'regalo' }, g)))
      .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));
  }
  function filaRegalo(g) {
    const det = g.tipo === 'entrega'
      ? `${g.cantidad} ${g.cantidad === 1 ? 'regalo' : 'regalos'} (total ${g.total_despues})${g.descripcion ? ` · ${g.descripcion}` : ''}`
      : `regalos de ${g.total_antes} a ${g.total_despues} · ${g.descripcion || ''}`;
    return `<li class="feed__i"><span class="feed__t">${esc(hora(g.creado_en))}</span>
      <span class="feed__b"><strong>${esc(g.nombres || '—')}</strong><br><span class="hint">${esc([g.folio, det, g.usuario_email].filter(Boolean).join(' · '))}</span></span>
      <span class="tag tag--${g.tipo === 'entrega' ? 'regalo' : 'correccion'}">${g.tipo === 'entrega' ? 'Regalo' : 'Corrección'}</span></li>`;
  }
  const filaMovimiento = (m) => (m._clase === 'regalo' ? filaRegalo(m) : filaAcceso(m));

  function grafica() {
    const datos = L.porHora(accesos, TZ);
    const box = $('#dash-chart');
    if (!datos.length) { box.innerHTML = '<p class="hint">La gráfica aparecerá con los primeros ingresos.</p>'; return; }
    const W = 560, H = 220, pad = { l: 34, r: 8, t: 14, b: 30 };
    const max = Math.max(...datos.map((d) => d.personas));
    const tope = Math.max(4, Math.ceil(max / 4) * 4);
    const bw = (W - pad.l - pad.r) / datos.length;
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / tope);
    const ticks = [0, tope / 2, tope];
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ingresos por hora: ${datos.map((d) => `${d.hora} ${d.personas} personas`).join(', ')}">
      ${ticks.map((t) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" class="chart__grid"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end" class="chart__ax">${t}</text>`).join('')}
      ${datos.map((d, i) => {
        const w = Math.min(bw * 0.64, 56), x = pad.l + i * bw + (bw - w) / 2, top = y(d.personas);
        return `<g><rect x="${x}" y="${top}" width="${w}" height="${y(0) - top}" rx="2" class="chart__bar"><title>${d.hora}: ${d.personas} personas</title></rect>
          <text x="${x + w / 2}" y="${top - 4}" text-anchor="middle" class="chart__v">${d.personas}</text>
          <text x="${x + w / 2}" y="${H - 10}" text-anchor="middle" class="chart__ax">${d.hora}</text></g>`;
      }).join('')}
    </svg>`;
  }

  let recarga = null;
  async function refrescarAccesos() {
    try { await cargarAccesos(); pintar(); } catch (e) { $('#dash-live').textContent = `No se pudieron cargar los accesos: ${e.message}`; }
  }
  function enVivo() {
    if (vivo) return;
    vivo = true;
    store.sb.channel('accesos-panel')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'accesos' }, (msg) => {
        if (msg && msg.new) { accesos.unshift(msg.new); pintar(); }
        clearTimeout(recarga); recarga = setTimeout(refrescarAccesos, 4000);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'regalos' }, (msg) => {
        if (msg && msg.new) { regalos.unshift(msg.new); pintar(); }
        clearTimeout(recarga); recarga = setTimeout(refrescarAccesos, 4000);
      })
      .subscribe((estado) => {
        $('#dash-live').textContent = estado === 'SUBSCRIBED'
          ? `En vivo · actualizado ${hora(new Date())}`
          : estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT' ? 'Sin tiempo real: los datos se actualizan cada minuto' : 'Conectando…';
      });
    setInterval(refrescarAccesos, 60000);
  }

  /* ---------------- CSV ---------------- */
  function primerUltimo(uid) {
    const ing = accesos.filter((a) => a.invitado_uid === uid && a.tipo === 'ingreso');
    if (!ing.length) return ['', ''];
    const t = ing.map((a) => new Date(a.creado_en).getTime());
    return [fechaHora(Math.min(...t)), fechaHora(Math.max(...t))];
  }
  $('#btn-rep-csv').addEventListener('click', () => {
    const cols = [
      { titulo: 'Folio', valor: 'folio' },
      { titulo: 'Invitados', valor: (r) => P().namesOf(r) },
      { titulo: 'Tipo', valor: (r) => P().tipoName(r.tipo) },
      { titulo: 'Activo', valor: (r) => (r.activo ? 'Sí' : 'No') },
      { titulo: 'Estado de confirmación', valor: 'estado' },
      { titulo: 'Pases asignados', valor: 'pases' },
      { titulo: 'Pases confirmados', valor: 'confirmados' },
      { titulo: 'Personas ingresadas', valor: 'ingresados' },
      { titulo: 'Lugares sin usar', valor: (r) => r.pases - r.ingresados },
      { titulo: 'QR', valor: (r) => (r.qrEstado === 'cancelado' ? 'Cancelado' : 'Activo') },
      { titulo: 'Primer ingreso', valor: (r) => primerUltimo(r.uid)[0] },
      { titulo: 'Último ingreso', valor: (r) => primerUltimo(r.uid)[1] },
      { titulo: 'Regalos registrados', valor: 'regalos' },
      { titulo: 'Asistentes', valor: 'asistentes' },
      { titulo: 'Observaciones', valor: 'observaciones' }
    ];
    const s = indicadores();
    const filas = P().list.slice().sort((a, b) => String(a.folio).localeCompare(String(b.folio)));
    const resumen = `\r\n\r\nResumen,Capacidad ${s.capacidad},Asignados ${s.asignados},Confirmados ${s.confirmados},Ingresados ${s.ingresados},Asistencia ${s.asistencia}%,Rechazos ${s.rechazos},Invitaciones con regalo ${s.regalosInv},Regalos ${s.regalosTotal}`;
    P().download(`reporte-final-${new Date().toISOString().slice(0, 10)}.csv`, L.csv(filas, cols) + resumen, 'text/csv;charset=utf-8');
  });
  $('#btn-log-csv').addEventListener('click', () => {
    const cols = [
      { titulo: 'Fecha y hora', valor: (a) => fechaHora(a.creado_en) },
      { titulo: 'Movimiento', valor: (a) => (a._clase === 'regalo' ? (a.tipo === 'entrega' ? 'Regalo' : 'Corrección de regalos') : (etiqueta[a.tipo] || a.tipo)) },
      { titulo: 'Folio', valor: 'folio' }, { titulo: 'Invitados', valor: 'nombres' },
      { titulo: 'Personas / regalos', valor: (a) => (a._clase === 'regalo' ? a.cantidad : a.personas) },
      { titulo: 'Total antes', valor: (a) => (a._clase === 'regalo' ? a.total_antes : a.ingresados_antes) },
      { titulo: 'Total después', valor: (a) => (a._clase === 'regalo' ? a.total_despues : a.ingresados_despues) },
      { titulo: 'Motivo', valor: (a) => motivoTxt[a.motivo] || a.motivo || '' },
      { titulo: 'Origen', valor: 'origen' }, { titulo: 'Usuario', valor: 'usuario_email' },
      { titulo: 'Dispositivo', valor: 'dispositivo' }, { titulo: 'Observaciones / descripción', valor: (a) => a.observaciones || a.descripcion || '' }
    ];
    P().download(`historial-accesos-${new Date().toISOString().slice(0, 10)}.csv`, L.csv(movimientos().reverse(), cols), 'text/csv;charset=utf-8');
  });

  /* =====================================================================
     PASE QR DE UN INVITADO
     ===================================================================== */
  let qrDe = null;
  const datosPase = (r) => ({
    nombres: r.nombres, participacion: P().tipoName(r.tipo), folio: r.folio, token: r.qrToken,
    pases: r.pases, confirmados: r.confirmados, estado: r.estado, qrEstado: r.qrEstado
  });
  function abrirQR(r) {
    qrDe = r;
    $('#qr-title').textContent = `Pase QR · ${P().namesOf(r)}`;
    const cancelado = r.qrEstado === 'cancelado';
    $('#qr-box').innerHTML = cancelado || !r.qrToken
      ? '<p class="err">QR cancelado: no permite el acceso.</p>'
      : window.PaseQR.svg(window.PaseQR.contenido(r.qrToken), { etiqueta: `Código QR de ${P().namesOf(r)}` });
    $('#qr-data').innerHTML = [['Folio', r.folio], ['Tipo', P().tipoName(r.tipo)], ['Pases', r.pases], ['Ingresaron', r.ingresados], ['Estado del QR', cancelado ? 'Cancelado' : 'Activo']]
      .map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    $('#qr-cancel').hidden = cancelado;
    $('#qr-reactivate').hidden = !cancelado;
    $('#qr-png').disabled = $('#qr-pdf').disabled = cancelado;
    $('#dlg-qr').showModal();
  }
  async function accionQR(fn, args, msg) {
    try { await store.rpc(fn, args); P().toast(msg); await P().reload(); const r = P().list.find((x) => x.uid === qrDe.uid); if (r) abrirQR(r); }
    catch (e) { P().toast(`Error: ${e.message}`); }
  }
  $('#qr-png').addEventListener('click', () => window.PaseQR.png(datosPase(qrDe)).catch((e) => P().toast(e.message)));
  $('#qr-pdf').addEventListener('click', () => window.PaseQR.pdf(datosPase(qrDe)).catch((e) => P().toast(e.message)));
  $('#qr-cancel').addEventListener('click', () => {
    const m = prompt(`Motivo de la cancelación del QR de ${P().namesOf(qrDe)}:`, '');
    if (m === null) return;
    accionQR('cancelar_qr', { p_uid: qrDe.uid, p_motivo: m }, 'QR cancelado');
  });
  $('#qr-reactivate').addEventListener('click', () => accionQR('reactivar_qr', { p_uid: qrDe.uid }, 'QR reactivado'));
  $('#qr-regen').addEventListener('click', () => {
    if (!confirm('Se generará un código nuevo y el QR anterior dejará de funcionar. ¿Continuar?')) return;
    accionQR('regenerar_qr', { p_uid: qrDe.uid }, 'QR regenerado');
  });

  /* =====================================================================
     ACCESOS DE UN INVITADO + CORRECCIÓN
     ===================================================================== */
  let accDe = null;
  async function abrirAccesos(r) {
    accDe = r;
    $('#acc-title').textContent = `Accesos · ${P().namesOf(r)}`;
    $('#acc-sum').textContent = `${r.folio} · ${r.pases} pases asignados · ${r.estado === 'pendiente' ? 'sin confirmar' : `${r.confirmados} confirmados`} · ${r.ingresados} ingresaron`;
    $('#acc-n').value = r.ingresados; $('#acc-n').max = r.pases;
    $('#acc-motivo').value = ''; $('#acc-err').textContent = '';
    $('#acc-reg-sum').textContent = `${r.regalos} ${r.regalos === 1 ? 'regalo registrado' : 'regalos registrados'}`;
    $('#acc-reg-n').value = r.regalos; $('#acc-reg-motivo').value = ''; $('#acc-reg-err').textContent = '';
    $('#acc-hist').innerHTML = '<li class="hint">Cargando…</li>';
    $('#dlg-acc').showModal();
    try {
      const h = await store.rpc('historial_accesos', { p_limite: 100, p_uid: r.uid });
      let g = [];
      try { g = await store.rpc('historial_regalos', { p_limite: 100, p_uid: r.uid }); } catch (e) { g = []; }
      const todo = h.map((a) => Object.assign({ _clase: 'acceso' }, a)).concat(g.map((x) => Object.assign({ _clase: 'regalo' }, x)))
        .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));
      $('#acc-hist').innerHTML = todo.length ? todo.map(filaMovimiento).join('') : '<li class="hint">Sin movimientos.</li>';
    } catch (e) { $('#acc-hist').innerHTML = `<li class="err">${esc(e.message)}</li>`; }
  }
  $('#acc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = parseInt($('#acc-n').value, 10), m = $('#acc-motivo').value.trim();
    if (isNaN(n) || n < 0 || n > accDe.pases) { $('#acc-err').textContent = `Escribe un número entre 0 y ${accDe.pases}.`; return; }
    if (m.length < 3) { $('#acc-err').textContent = 'Escribe el motivo de la corrección.'; return; }
    if (n === accDe.ingresados) { $('#acc-err').textContent = 'El número es igual al actual.'; return; }
    try {
      await store.rpc('corregir_acceso', { p_uid: accDe.uid, p_ingresados: n, p_motivo: m });
      P().toast('Corrección registrada');
      $('#dlg-acc').close();
      await P().reload(); await refrescarAccesos();
    } catch (err) { $('#acc-err').textContent = err.message; }
  });

  $('#acc-reg-save').addEventListener('click', async () => {
    const n = parseInt($('#acc-reg-n').value, 10), m = $('#acc-reg-motivo').value.trim();
    if (isNaN(n) || n < 0 || n > 100) { $('#acc-reg-err').textContent = 'Escribe un número entre 0 y 100.'; return; }
    if (m.length < 3) { $('#acc-reg-err').textContent = 'Escribe el motivo de la corrección.'; return; }
    if (n === accDe.regalos) { $('#acc-reg-err').textContent = 'El número es igual al actual.'; return; }
    try {
      await store.rpc('corregir_regalos', { p_uid: accDe.uid, p_total: n, p_motivo: m });
      P().toast('Corrección de regalos registrada');
      $('#dlg-acc').close();
      await P().reload(); await refrescarAccesos();
    } catch (err) { $('#acc-reg-err').textContent = err.message; }
  });

  document.getElementById('rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act="qr"], [data-act="accesos"]');
    if (!b) return;
    const r = P().list.find((x) => x.id === b.closest('tr').dataset.id);
    if (!r) return;
    if (b.dataset.act === 'qr') abrirQR(r); else abrirAccesos(r);
  });

  /* =====================================================================
     USUARIOS Y ROLES
     ===================================================================== */
  async function pintarRoles() {
    try {
      const roles = await store.rpc('listar_roles', {});
      $('#roles-list').innerHTML = roles.map((r) => `<li class="feed__i"><span class="feed__b"><strong>${esc(r.nombre || r.email)}</strong><br><span class="hint">${esc(r.email)}</span></span>
        <span class="tag tag--${r.rol === 'admin' ? 'correccion' : r.rol === 'regalos' ? 'regalo' : 'ingreso'}">${r.rol === 'admin' ? 'Administrador' : r.rol === 'regalos' ? 'Regalos' : 'Acceso'}</span>
        <button type="button" class="btn btn--sm btn--danger" data-quitar="${esc(r.email)}">Quitar</button></li>`).join('') || '<li class="hint">Sin usuarios.</li>';
    } catch (e) { $('#roles-list').innerHTML = `<li class="err">${esc(e.message)}</li>`; }
  }
  $('#btn-roles').addEventListener('click', () => { $('#r-err').textContent = ''; $('#dlg-roles').showModal(); pintarRoles(); });
  $('#roles-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-quitar]');
    if (!b || !confirm(`¿Quitar el acceso de ${b.dataset.quitar}?`)) return;
    try { await store.rpc('quitar_rol', { p_email: b.dataset.quitar }); P().toast('Acceso retirado'); pintarRoles(); }
    catch (err) { P().toast(`Error: ${err.message}`); }
  });
  $('#roles-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#r-err').textContent = '';
    try {
      await store.rpc('asignar_rol', { p_email: $('#r-email').value.trim(), p_rol: $('#r-rol').value, p_nombre: $('#r-nombre').value.trim() || null });
      P().toast('Rol asignado');
      $('#r-email').value = ''; $('#r-nombre').value = '';
      pintarRoles();
    } catch (err) { $('#r-err').textContent = err.message; }
  });

  /* =====================================================================
     AUDITORÍA
     ===================================================================== */
  const campo = { regalos_entregados: 'Regalos', regalo_ultimo_en: 'Último regalo', pases_ingresados: 'Ingresados', pases: 'Pases', qr_estado: 'Estado del QR', qr_token: 'Código QR', estado: 'Confirmación', confirmados: 'Confirmados', activo: 'Activo', nombres: 'Nombres', tipo: 'Tipo', observaciones: 'Observaciones' };
  $('#btn-audit').addEventListener('click', async () => {
    $('#audit-list').innerHTML = '<li class="hint">Cargando…</li>';
    $('#dlg-audit').showModal();
    const { data, error } = await store.sb.from('auditoria').select('*').order('creado_en', { ascending: false }).limit(200);
    if (error) { $('#audit-list').innerHTML = `<li class="err">${esc(error.message)}</li>`; return; }
    $('#audit-list').innerHTML = (data || []).map((a) => {
      const c = a.cambios || {};
      const det = a.accion === 'update'
        ? Object.entries(c).map(([k, v]) => `${campo[k] || k}: ${JSON.stringify(v.antes)} → ${JSON.stringify(v.despues)}`).join(' · ')
        : a.tabla === 'roles_usuario' ? `${c.email || ''} ${c.rol || ''}` : (c.nombres ? [].concat(c.nombres).join(', ') : '');
      return `<li class="feed__i"><span class="feed__t">${esc(fechaHora(a.creado_en))}</span>
        <span class="feed__b"><strong>${esc(a.folio || a.tabla)} · ${esc(a.accion)}</strong> <span class="hint">por ${esc(a.usuario_email || '—')}</span><br>
        <span class="hint">${esc(det)}${a.motivo ? ` · Motivo: ${esc(a.motivo)}` : ''}</span></span></li>`;
    }).join('') || '<li class="hint">Sin movimientos.</li>';
  });

  /* =====================================================================
     INICIO
     ===================================================================== */
  document.addEventListener('panel:listo', async (e) => {
    if (!e.detail.supa) return;
    store = e.detail.store;
    let rol = null;
    try { rol = await store.rpc('mi_rol', {}); } catch (err) { rol = null; }
    if (!rol || rol.rol !== 'admin') {
      // Aún no se ejecuta supabase/acceso.sql o la cuenta no es administradora
      P().notice('El control de acceso requiere ejecutar supabase/acceso.sql y una cuenta con rol de administrador.', !!rol);
      return;
    }
    ['#dash', '#btn-acceso', '#btn-regalos', '#btn-roles', '#btn-audit'].forEach((s) => { $(s).hidden = false; });
    listo = true;
    await refrescarAccesos();
    enVivo();
  });
  document.addEventListener('panel:datos', () => pintar());
})();
