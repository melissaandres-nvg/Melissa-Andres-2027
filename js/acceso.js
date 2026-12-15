/* =====================================================================
   CONTROL DE ACCESO (acceso.html)
   ---------------------------------------------------------------------
   - Inicia sesión con Supabase Auth (cuentas creadas por los novios).
   - Escanea el QR con la cámara (BarcodeDetector o jsQR en iPhone).
   - Escanear SOLO consulta. El ingreso se registra cuando el operador
     confirma cuántas personas entran (registrar_ingreso, atómico e
     idempotente en el servidor).
   - Nunca muestra un ingreso como registrado si el servidor no lo
     confirmó. Sin conexión: aviso visible y lista de contingencia.
   No necesitas editar este archivo.
   ===================================================================== */
(function () {
  'use strict';

  const C = window.CONFIG || {};
  const L = window.AccesoLogica;
  const CFG = C.datos || {};
  const SB = CFG.supabase || {};
  const A = C.acceso || {};
  const TZ = C.zonaHoraria || 'America/Mexico_City';
  const TIPOS = (window.INVITADOS && window.INVITADOS.tipos) || {};
  const PREFIJO = A.prefijoQR || 'MA27';
  // Modo de la página: 'acceso' (acceso.html) o 'regalos' (regalos.html). Mismo QR, funciones distintas.
  const REGALOS = document.body.dataset.modo === 'regalos';
  const FN = REGALOS
    ? { consultar: 'consultar_regalo', buscar: 'buscar_regalos', historial: 'historial_regalos', registrar: 'registrar_regalo' }
    : { consultar: 'consultar_pase', buscar: 'buscar_invitados', historial: 'historial_accesos', registrar: 'registrar_ingreso' };
  const ROLES = REGALOS ? ['admin', 'regalos'] : ['admin', 'operador'];
  const LS = { cont: REGALOS ? 'regalos-contingencia' : 'acceso-contingencia', disp: 'acceso-dispositivo' };
  const regalosTxt = (n) => `${n} ${n === 1 ? 'regalo' : 'regalos'}`;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const joinNames = (a) => { a = (a || []).filter(Boolean); return a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`; };
  const tipoName = (k) => (TIPOS[k] && TIPOS[k].participacion) || k || '';
  const personas = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
  const hora = (d) => new Intl.DateTimeFormat('es-MX', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
  const fechaHora = (d) => new Intl.DateTimeFormat('es-MX', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
  };

  // Identificador corto del dispositivo (queda en el historial)
  let device = ls.get(LS.disp);
  if (!device) { device = `disp-${L.uuid().slice(0, 6)}`; ls.set(LS.disp, device); }

  let sb = null, yo = null, online = navigator.onLine !== false;
  let actual = null, origen = 'qr', idem = null, ocupado = false, n = 1, rango = null;

  /* =====================================================================
     AVISOS, SONIDO Y VIBRACIÓN
     ===================================================================== */
  let toastT = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
  }
  let audio = null;
  function desbloquearAudio() {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  document.addEventListener('pointerdown', desbloquearAudio, { once: true });
  function aviso(tipo) {
    if (A.vibracion !== false && navigator.vibrate) {
      try { navigator.vibrate({ ok: [90], warn: [140, 90, 140], bad: [420, 120, 420] }[tipo] || [60]); } catch (e) { /* nada */ }
    }
    if (A.sonido === false || !audio) return;
    const seq = { ok: [[880, 0.11], [1320, 0.2]], warn: [[660, 0.16], [660, 0.16]], bad: [[196, 0.5]] }[tipo];
    if (!seq) return;
    let t = audio.currentTime + 0.01;
    seq.forEach(([f, d]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo === 'bad' ? 'square' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(tipo === 'bad' ? 0.18 : 0.32, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(audio.destination);
      o.start(t); o.stop(t + d + 0.03);
      t += d + 0.07;
    });
  }

  /* =====================================================================
     CONEXIÓN
     ===================================================================== */
  function marcarConexion(v) {
    online = v;
    const net = $('#net');
    net.classList.toggle('is-on', v);
    net.classList.toggle('is-off', !v);
    $('span', net).textContent = v ? 'En línea' : 'Sin conexión';
    $('#offline').hidden = v || !yo;
    actualizarBotonRegistro();
  }
  async function rpc(fn, args, ms = 9000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const { data, error } = await sb.rpc(fn, args || {}).abortSignal(ctrl.signal);
      if (error) throw error;
      marcarConexion(true);
      return data;
    } catch (e) {
      if (ctrl.signal.aborted || L.esErrorDeRed(e)) {
        marcarConexion(false);
        const err = new Error('Sin conexión con el servidor'); err.red = true; throw err;
      }
      if (/no autorizado|jwt|42501/i.test(`${e.message} ${e.code}`)) {
        const err = new Error('Tu sesión no tiene permisos de acceso. Vuelve a iniciar sesión.'); err.auth = true; throw err;
      }
      throw new Error(e.message || 'Error del servidor');
    } finally { clearTimeout(t); }
  }
  async function verificar() {
    if (!sb || !yo) return;
    try {
      const r = await rpc('mi_rol', {}, 6000);
      if (yo._offline && r && r.rol) { yo = null; await entrar(); }   // regresó la conexión tras abrir sin internet
    } catch (e) { /* marcarConexion ya lo refleja */ }
  }
  window.addEventListener('offline', () => marcarConexion(false));
  window.addEventListener('online', verificar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(); });

  /* =====================================================================
     VISTAS
     ===================================================================== */
  function mostrar(id) {
    $$('.view').forEach((v) => { v.hidden = v.id !== id; });
    $$('.tab[data-view]').forEach((t) => {
      const on = t.dataset.view === id;
      t.classList.toggle('is-on', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    if (id !== 'v-scan') pararCamara();
    if (id === 'v-hist') cargarHistorial();
    if (id === 'v-search') setTimeout(() => $('#q').focus(), 50);
    if (id === 'v-cont') infoContingencia();
  }
  $('#tabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab[data-view]');
    if (t) mostrar(t.dataset.view);
  });

  /* =====================================================================
     CÁMARA Y LECTURA DEL QR
     ===================================================================== */
  const video = $('#video');
  const lienzo = document.createElement('canvas');
  const ctx2d = lienzo.getContext('2d', { willReadFrequently: true });
  let stream = null, escaneando = false, detector = null, frente = 'environment';
  let ultimo = '', ultimoEn = 0;

  async function iniciarCamara() {
    desbloquearAudio();
    $('#cam-err').textContent = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('#cam-err').textContent = 'Este navegador no permite usar la cámara. Abre la página con https en Safari (iPhone) o Chrome (Android).';
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: frente }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (e) {
      $('#cam-err').textContent = e && e.name === 'NotAllowedError'
        ? 'Permiso de cámara denegado. Actívalo en los ajustes del navegador para este sitio.'
        : 'No se pudo abrir la cámara. Usa la búsqueda por nombre o folio.';
      return;
    }
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* iOS reproduce al tener srcObject */ }
    if (!detector && 'BarcodeDetector' in window) {
      try {
        const f = await window.BarcodeDetector.getSupportedFormats();
        if (f.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch (e) { detector = null; }
    }
    escaneando = true;
    $('#scanner').classList.remove('is-idle');
    $('#scan-idle').hidden = true;
    $('#btn-cam-stop').hidden = false;
    $('#btn-cam-switch').hidden = false;
    ciclo();
  }
  function pararCamara() {
    escaneando = false;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    $('#scanner').classList.add('is-idle');
    $('#scan-idle').hidden = false;
    $('#btn-cam-stop').hidden = true;
    $('#btn-cam-switch').hidden = true;
  }
  function ciclo() {
    if (!escaneando) return;
    leerCuadro().catch(() => null).finally(() => { if (escaneando) setTimeout(() => requestAnimationFrame(ciclo), 110); });
  }
  async function leerCuadro() {
    if (!$('#sheet').hidden || video.readyState < 2 || !video.videoWidth) return;
    let texto = null;
    if (detector) {
      const r = await detector.detect(video);
      if (r && r.length) texto = r[0].rawValue;
    } else if (window.jsQR) {
      const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
      if (lienzo.width !== w) { lienzo.width = w; lienzo.height = h; }
      ctx2d.drawImage(video, 0, 0, w, h);
      const img = ctx2d.getImageData(0, 0, w, h);
      const code = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
      if (code && code.data) texto = code.data;
    }
    if (!texto) return;
    const ahora = Date.now();
    if (texto === ultimo && ahora - ultimoEn < 3500) return;
    ultimo = texto; ultimoEn = ahora;
    consultar(texto);
  }
  $('#btn-cam').addEventListener('click', iniciarCamara);
  $('#btn-cam-stop').addEventListener('click', pararCamara);
  $('#btn-cam-switch').addEventListener('click', async () => {
    frente = frente === 'environment' ? 'user' : 'environment';
    pararCamara(); await iniciarCamara();
  });

  /* =====================================================================
     HOJA DE RESULTADO
     ===================================================================== */
  const sheet = $('#sheet');
  function abrirHoja() {
    sheet.hidden = false;
    sheet.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  }
  function cerrarHoja() {
    sheet.hidden = true;
    document.body.style.overflow = '';
    actual = null; idem = null;
    ultimoEn = Date.now();   // evita releer al instante el mismo código
    if ($('#v-search').hidden === false) $('#q').focus();
  }
  $('#s-close').addEventListener('click', cerrarHoja);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden && !ocupado) cerrarHoja(); });

  function estiloHoja(clase, titulo, icono) {
    sheet.className = `sheet is-${clase}`;
    $('#s-title').textContent = titulo;
    $('#s-icon').textContent = icono;
    void sheet.offsetWidth; sheet.classList.add('is-flash');
  }
  function limpiarHoja() {
    $('#s-name').textContent = '';
    $('#s-meta').textContent = '';
    $('#s-why').innerHTML = '';
    $('#s-stats').innerHTML = '';
    $('#s-stats').classList.remove('stats--3');
    $('#s-obs').hidden = true;
    $('#s-admit').hidden = true;
    $('#s-out').hidden = true;
    $('#s-retry').hidden = true;
    $('#s-histbox').hidden = true;
    $('#s-hist').innerHTML = '';
    $('#s-notes').value = '';
  }
  function hojaCargando() {
    limpiarHoja();
    sheet.className = 'sheet is-loading';
    $('#s-title').textContent = 'Consultando pase…';
    $('#s-icon').textContent = '…';
    $('#s-close').textContent = 'Cancelar';
    abrirHoja();
  }
  function hojaError(titulo, detalle, tipo = 'bad') {
    limpiarHoja();
    const s = L.semaforo('rojo');
    estiloHoja(tipo === 'bad' ? s.clase : 'warn', titulo, tipo === 'bad' ? s.icono : '!');
    $('#s-name').textContent = detalle || '';
    $('#s-close').textContent = 'Escanear otro';
    abrirHoja();
    aviso(tipo === 'bad' ? 'bad' : 'warn');
  }

  async function consultar(texto) {
    const r = L.leerQR(texto, PREFIJO);
    if (r.error) { hojaError('Código no válido', L.mensajeLectura(r.error)); return; }
    hojaCargando();
    try {
      const res = await rpc(FN.consultar, { p_token: r.token, p_dispositivo: device });
      mostrarPase(res, 'qr');
    } catch (e) {
      if (e.red) hojaError('Sin conexión', 'No se pudo consultar el pase. Busca por nombre en la lista de contingencia y anota el ingreso a mano.', 'warn');
      else if (e.auth) { hojaError('Sesión no válida', e.message); }
      else hojaError('Error', e.message);
    }
  }

  function mostrarPase(p, org, sinConexion) {
    if (REGALOS) return mostrarRegalo(p, org, sinConexion);
    limpiarHoja();
    actual = p; origen = org; idem = L.uuid();
    const s = L.semaforo(sinConexion ? 'amarillo' : p.semaforo);
    estiloHoja(s.clase, sinConexion ? 'Consulta sin conexión' : s.titulo, s.icono);
    $('#s-close').textContent = org === 'qr' ? 'Escanear otro' : 'Cerrar';
    abrirHoja();

    if (p.encontrado === false) {
      $('#s-name').textContent = (p.motivos && p.motivos[0]) || 'Código no reconocido';
      $('#s-meta').textContent = 'El código no corresponde a ningún pase vigente.';
      aviso('bad');
      return;
    }
    $('#s-name').textContent = joinNames(p.nombres);
    $('#s-meta').textContent = [p.folio, tipoName(p.tipo)].filter(Boolean).join(' · ');
    const motivos = (p.motivos || []).slice();
    if (sinConexion) motivos.unshift(`Datos guardados a las ${hora(guardada().guardado)}. Podrían haber cambiado.`);
    $('#s-why').innerHTML = motivos.map((m) => `<li>${esc(m)}</li>`).join('');
    const conf = p.estado === 'pendiente' ? '—' : p.confirmados;
    $('#s-stats').innerHTML = [
      ['Asignados', p.pases], ['Confirmados', conf], ['Ingresaron', p.ingresados], ['Disponibles', p.disponibles, 'is-key']
    ].map(([l, v, c]) => `<div class="${c || ''}"><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('');
    const obs = [p.observaciones && `Observaciones: ${p.observaciones}`, p.asistentes && `Asistentes confirmados: ${p.asistentes}`].filter(Boolean).join(' · ');
    if (obs) { $('#s-obs').textContent = obs; $('#s-obs').hidden = false; }

    if (sinConexion) {
      $('#s-out').hidden = false;
      $('#s-out').className = 'outcome is-bad';
      $('#s-out-t').textContent = 'No se puede registrar sin conexión';
      $('#s-out-d').textContent = 'Anota en papel el folio, las personas y la hora. Captúralo cuando regrese internet.';
      aviso('warn');
      return;
    }

    rango = L.rangoPersonas(p);
    if (rango.puede) {
      n = rango.inicial;
      $('#s-admit').hidden = false;
      pintarContador();
    }
    aviso(s.sonido);
    if (p.uid) cargarHistorialPase(p.uid);
  }

  // ---------- Modo regalos: misma hoja, otra información ----------
  function mostrarRegalo(p, org, sinConexion) {
    limpiarHoja();
    actual = p; origen = org; idem = L.uuid();
    const s = L.semaforoRegalo(sinConexion ? 'amarillo' : p.semaforo);
    estiloHoja(s.clase, sinConexion ? 'Consulta sin conexión' : s.titulo, s.icono);
    $('#s-close').textContent = org === 'qr' ? 'Escanear otro' : 'Cerrar';
    abrirHoja();
    if (p.encontrado === false) {
      $('#s-name').textContent = (p.motivos && p.motivos[0]) || 'Código no reconocido';
      $('#s-meta').textContent = 'El código no corresponde a ningún pase vigente.';
      aviso('bad');
      return;
    }
    $('#s-name').textContent = joinNames(p.nombres);
    $('#s-meta').textContent = [p.folio, tipoName(p.tipo)].filter(Boolean).join(' · ');
    const motivos = (p.motivos || []).slice();
    if (sinConexion) motivos.unshift(`Datos guardados a las ${hora(guardada().guardado)}. Podrían haber cambiado.`);
    $('#s-why').innerHTML = motivos.map((m) => `<li>${esc(m)}</li>`).join('');
    $('#s-stats').innerHTML = [['Pases', p.pases], ['Ingresaron', p.ingresados], ['Regalos', p.regalos || 0, 'is-key']]
      .map(([l, v, c]) => `<div class="${c || ''}"><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('#s-stats').classList.add('stats--3');
    if (p.observaciones) { $('#s-obs').textContent = `Observaciones: ${p.observaciones}`; $('#s-obs').hidden = false; }
    if (sinConexion) {
      $('#s-out').hidden = false;
      $('#s-out').className = 'outcome is-bad';
      $('#s-out-t').textContent = 'No se puede registrar sin conexión';
      $('#s-out-d').textContent = 'Anota en papel el folio, la cantidad de regalos y la hora. Captúralo cuando regrese internet.';
      aviso('warn');
      return;
    }
    rango = L.rangoRegalos(p);
    if (rango.puede) { n = rango.inicial; $('#s-admit').hidden = false; pintarContador(); }
    aviso(s.sonido);
    if (p.uid) cargarHistorialPase(p.uid);
  }

  function pintarContador() {
    if (REGALOS) {
      n = L.ajustarPersonas(n, rango);
      $('#s-n').textContent = n;
      $$('#s-admit .counter__btn').forEach((b) => { b.disabled = ocupado || (b.dataset.step === '-1' ? n <= rango.min : n >= rango.max); });
      $('#s-n-hint').textContent = 'No consume pases de acceso';
      actualizarBotonRegistro();
      return;
    }
    n = L.ajustarPersonas(n, rango);
    $('#s-n').textContent = n;
    $$('#s-admit .counter__btn').forEach((b) => {
      b.disabled = ocupado || (b.dataset.step === '-1' ? n <= rango.min : n >= rango.max);
    });
    const restantesConf = Math.max(0, (actual.confirmados || 0) - (actual.ingresados || 0));
    const notas = [`Máximo ${rango.max} (lugares disponibles)`];
    if (actual.estado !== 'pendiente' && actual.estado !== 'rechazado' && n > restantesConf) notas.push(`supera a los ${restantesConf} confirmados pendientes`);
    $('#s-n-hint').textContent = notas.join(' · ');
    actualizarBotonRegistro();
  }
  function actualizarBotonRegistro() {
    const b = $('#s-go');
    if (!rango) return;
    b.textContent = !online ? 'Sin conexión: no se puede registrar'
      : REGALOS ? `Registrar entrega de ${regalosTxt(n)}` : `Registrar ingreso de ${personas(n)}`;
    b.disabled = ocupado || !online || !rango.puede;
  }
  $('#s-admit').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b || ocupado) return;
    n += parseInt(b.dataset.step, 10);
    pintarContador();
  });

  async function registrar() {
    if (ocupado || !actual || !actual.uid || !idem) return;
    if (!online) { toast('Sin conexión: el ingreso no se puede registrar'); return; }
    ocupado = true;
    pintarContador();
    const out = $('#s-out');
    out.hidden = false; out.className = 'outcome is-pending';
    $('#s-out-t').textContent = 'Registrando…';
    $('#s-out-d').textContent = REGALOS ? 'Espera la confirmación del servidor.' : 'Espera la confirmación del servidor antes de dejar pasar.';
    $('#s-retry').hidden = true;
    try {
      const r = REGALOS
        ? await rpc(FN.registrar, {
          p_uid: actual.uid, p_idem: idem, p_cantidad: n, p_descripcion: $('#s-notes').value.trim() || null,
          p_origen: origen, p_dispositivo: device
        }, 12000)
        : await rpc(FN.registrar, {
          p_uid: actual.uid, p_personas: n, p_idem: idem, p_origen: origen,
          p_dispositivo: device, p_observaciones: $('#s-notes').value.trim() || null
        }, 12000);
      const m = REGALOS ? L.mensajeRegalo(r) : L.mensajeRegistro(r);
      out.className = `outcome ${m.ok ? 'is-ok' : 'is-bad'}`;
      $('#s-out-t').textContent = m.ok ? `✓ ${m.titulo}` : m.titulo;
      $('#s-out-d').textContent = `${m.detalle}${r && r.hora ? ` · ${hora(r.hora)}` : ''}`;
      aviso(m.ok ? 'ok' : 'bad');
      $('#s-admit').hidden = true;
      if (m.ok && REGALOS) {
        actual.regalos = r.total;
        const dd = $$('#s-stats dd');
        if (dd[2]) dd[2].textContent = r.total;
      } else if (m.ok) {
        actual.ingresados = r.ingresados;
        actual.disponibles = r.disponibles != null ? r.disponibles : Math.max(0, actual.pases - r.ingresados);
        const dd = $$('#s-stats dd');
        if (dd[2]) dd[2].textContent = actual.ingresados;
        if (dd[3]) dd[3].textContent = actual.disponibles;
      }
      idem = null;
      cargarHistorialPase(actual.uid);
      if (!$('#v-hist').hidden) cargarHistorial();
    } catch (e) {
      out.className = 'outcome is-bad';
      if (e.red) {
        $('#s-out-t').textContent = 'No se confirmó el registro';
        $('#s-out-d').textContent = `Sin respuesta del servidor: ${REGALOS ? 'la entrega' : 'el ingreso'} NO está confirmad${REGALOS ? 'a' : 'o'}. Usa «Reintentar» cuando vuelva la conexión; no se duplicará.`;
        $('#s-retry').hidden = false;
        aviso('warn');
      } else {
        $('#s-out-t').textContent = 'No se registró';
        $('#s-out-d').textContent = e.message;
        idem = L.uuid();
        aviso('bad');
      }
    } finally {
      ocupado = false;
      if (!$('#s-admit').hidden) pintarContador();
    }
  }
  $('#s-go').addEventListener('click', registrar);
  $('#s-retry').addEventListener('click', () => {
    // Mismo idem y misma cantidad: si el primer intento sí llegó, el servidor lo devuelve sin duplicar
    $('#s-admit').hidden = true;
    registrar();
  });

  async function cargarHistorialPase(uid) {
    try {
      const h = await rpc(FN.historial, { p_limite: 10, p_uid: uid });
      $('#s-histbox').hidden = !h.length;
      $('#s-hist').innerHTML = h.map(filaHistorial).join('');
    } catch (e) { $('#s-histbox').hidden = true; }
  }

  /* =====================================================================
     BÚSQUEDA MANUAL
     ===================================================================== */
  let qT = null, qSeq = 0;
  function tarjeta(p, i) {
    return `<li><button type="button" class="res" data-i="${i}">
      <span class="res__dot dot dot--${esc(p.semaforo)}" aria-hidden="true"></span>
      <span><span class="res__n">${esc(joinNames(p.nombres))}</span><span class="res__m"> ${esc(p.folio)} · ${esc(tipoName(p.tipo))}</span></span>
      ${REGALOS
        ? `<span class="res__c">${esc(p.regalos || 0)}<small>${(p.regalos || 0) === 1 ? 'regalo' : 'regalos'}</small></span>`
        : `<span class="res__c">${esc(p.disponibles)}/${esc(p.pases)}<small>disponibles</small></span>`}
    </button><span class="sr-only">${esc((REGALOS ? L.semaforoRegalo : L.semaforo)(p.semaforo).titulo)}</span></li>`;
  }
  let resultados = [];
  async function buscar() {
    const q = $('#q').value.trim();
    const seq = ++qSeq;
    if (q.length < 2) { $('#results').innerHTML = ''; $('#q-info').textContent = ''; return; }
    if (!online) return buscarSinConexion(q);
    $('#q-info').textContent = 'Buscando…';
    try {
      const r = await rpc(FN.buscar, { p_q: q });
      if (seq !== qSeq) return;
      resultados = (r || []).map((x) => Object.assign({ encontrado: true }, x));
      $('#results').innerHTML = resultados.map(tarjeta).join('');
      $('#q-info').textContent = resultados.length ? `${resultados.length} resultado(s)` : 'Sin resultados';
    } catch (e) {
      if (e.red) buscarSinConexion(q); else $('#q-info').textContent = e.message;
    }
  }
  function buscarSinConexion(q) {
    const g = guardada();
    resultados = L.buscarLocal(g && g.invitados, q).map((x) => Object.assign({ encontrado: true, _local: true }, x));
    $('#results').innerHTML = resultados.map(tarjeta).join('');
    $('#q-info').textContent = g ? `Sin conexión: resultados de la lista guardada (${fechaHora(g.guardado)}), solo consulta.` : 'Sin conexión y sin lista de contingencia guardada.';
  }
  $('#q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(buscar, 320); });
  $('#results').addEventListener('click', (e) => {
    const b = e.target.closest('.res');
    if (!b) return;
    const p = resultados[+b.dataset.i];
    if (p) mostrarPase(p, 'manual', !!p._local || !online);
  });

  /* =====================================================================
     HISTORIAL
     ===================================================================== */
  const etiquetaTipo = { ingreso: 'Ingreso', rechazo: 'Rechazo', correccion: 'Corrección', entrega: 'Regalo' };
  const textoMotivo = { invalido: 'código no válido', cancelado: 'pase cancelado', agotado: 'pases agotados', excede: 'excedía los lugares', correccion: 'corrección' };
  function filaHistorial(a) {
    if (REGALOS) {
      const det = a.tipo === 'entrega'
        ? `${regalosTxt(a.cantidad)} · ${a.total_despues} en total${a.descripcion ? ` · ${a.descripcion}` : ''}`
        : `corrección de ${a.total_antes} a ${a.total_despues}${a.descripcion ? ` · ${a.descripcion}` : ''}`;
      const meta = [a.folio, det, a.usuario_email && a.usuario_email.split('@')[0]].filter(Boolean).join(' · ');
      return `<li><span class="hist__t">${esc(hora(a.creado_en))}</span><span><span class="hist__n">${esc(a.nombres || '—')}</span><br><span class="hist__m">${esc(meta)}</span></span><span class="tag tag--${a.tipo === 'entrega' ? 'ingreso' : 'correccion'}">${esc(etiquetaTipo[a.tipo] || a.tipo)}</span></li>`;
    }
    const quien = a.nombres || (a.motivo === 'invalido' ? 'Código no reconocido' : '—');
    const detalle = a.tipo === 'ingreso'
      ? `${personas(a.personas)} · ${a.ingresados_despues} en total`
      : a.tipo === 'correccion' ? `de ${a.ingresados_antes} a ${a.ingresados_despues}${a.observaciones ? ` · ${a.observaciones}` : ''}`
      : (textoMotivo[a.motivo] || a.motivo || '');
    const meta = [a.folio, detalle, a.usuario_email && a.usuario_email.split('@')[0], a.origen === 'manual' ? 'búsqueda' : null].filter(Boolean).join(' · ');
    return `<li><span class="hist__t">${esc(hora(a.creado_en))}</span><span><span class="hist__n">${esc(quien)}</span><br><span class="hist__m">${esc(meta)}</span></span><span class="tag tag--${esc(a.tipo)}">${esc(etiquetaTipo[a.tipo] || a.tipo)}</span></li>`;
  }
  async function cargarHistorial() {
    if (!yo) return;
    try {
      const h = await rpc(FN.historial, { p_limite: A.historialVisible || 30, p_uid: null });
      $('#hist').innerHTML = h.length ? h.map(filaHistorial).join('') : `<li><span></span><span class="muted">Aún no hay ${REGALOS ? 'regalos' : 'accesos'} registrados.</span><span></span></li>`;
    } catch (e) {
      $('#hist').innerHTML = `<li><span></span><span class="err">${esc(e.red ? 'Sin conexión: no se puede consultar el historial.' : e.message)}</span><span></span></li>`;
    }
  }
  $('#btn-hist').addEventListener('click', cargarHistorial);

  /* =====================================================================
     CONTINGENCIA
     ===================================================================== */
  function guardada() { try { return JSON.parse(ls.get(LS.cont) || 'null'); } catch (e) { return null; } }
  function infoContingencia() {
    const g = guardada();
    $('#cont-info').textContent = g
      ? `Lista guardada en este dispositivo: ${fechaHora(g.guardado)} · ${g.invitados.length} invitaciones. Los ingresos mostrados son los de ese momento.`
      : 'Aún no hay lista guardada. Actualízala antes del evento (con internet).';
  }
  async function sincronizar(silencioso) {
    try {
      const r = await rpc('lista_contingencia', {}, 15000);
      const ok = ls.set(LS.cont, JSON.stringify({ guardado: new Date().toISOString(), generado: r.generado, invitados: r.invitados || [] }));
      if (!silencioso) toast(ok ? 'Lista de contingencia actualizada' : 'No se pudo guardar la lista en este dispositivo');
      infoContingencia();
    } catch (e) { if (!silencioso) toast(e.red ? 'Sin conexión: se conserva la última lista guardada' : e.message); }
  }
  const columnas = REGALOS ? [
    { titulo: 'Folio', valor: 'folio' },
    { titulo: 'Invitados', valor: (p) => joinNames(p.nombres) },
    { titulo: 'Tipo', valor: (p) => tipoName(p.tipo) },
    { titulo: 'Pases', valor: 'pases' },
    { titulo: 'Regalos registrados (al guardar)', valor: (p) => p.regalos || 0 },
    { titulo: 'Estado del pase', valor: (p) => (p.qr_estado === 'cancelado' ? 'Cancelado' : 'Activo') },
    { titulo: 'Regalos (manual)', valor: () => '' },
    { titulo: 'Hora (manual)', valor: () => '' }
  ] : [
    { titulo: 'Folio', valor: 'folio' },
    { titulo: 'Invitados', valor: (p) => joinNames(p.nombres) },
    { titulo: 'Tipo', valor: (p) => tipoName(p.tipo) },
    { titulo: 'Pases asignados', valor: 'pases' },
    { titulo: 'Confirmados', valor: (p) => (p.estado === 'pendiente' ? 'Pendiente' : p.confirmados) },
    { titulo: 'Ingresados (al guardar)', valor: 'ingresados' },
    { titulo: 'Disponibles (al guardar)', valor: 'disponibles' },
    { titulo: 'Estado del pase', valor: (p) => (p.qr_estado === 'cancelado' ? 'Cancelado' : 'Activo') },
    { titulo: 'Observaciones', valor: (p) => p.observaciones || '' },
    { titulo: 'Ingresan (manual)', valor: () => '' },
    { titulo: 'Hora (manual)', valor: () => '' }
  ];
  function descargar(nombre, texto, tipo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
    a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  $('#btn-cont-sync').addEventListener('click', () => sincronizar(false));
  $('#btn-cont-csv').addEventListener('click', () => {
    const g = guardada();
    if (!g) { toast('Primero actualiza la lista (con internet)'); return; }
    descargar(`${REGALOS ? 'regalos-' : ''}contingencia-${g.guardado.slice(0, 16).replace(/[:T]/g, '-')}.csv`, L.csv(g.invitados, columnas), 'text/csv;charset=utf-8');
  });
  $('#btn-cont-print').addEventListener('click', () => {
    const g = guardada();
    if (!g) { toast('Primero actualiza la lista (con internet)'); return; }
    let box = $('.print-list');
    if (!box) { box = document.createElement('div'); box.className = 'print-list'; document.body.appendChild(box); }
    const n2 = C.novios || {};
    box.innerHTML = `<h1>Lista de contingencia · ${esc(n2.novia)} &amp; ${esc(n2.novio)}</h1>
      <p>Guardada: ${esc(fechaHora(g.guardado))} · ${g.invitados.length} invitaciones · Anotar folio, personas y hora de cada ingreso.</p>
      <table><thead><tr>${columnas.map((c) => `<th>${esc(c.titulo)}</th>`).join('')}</tr></thead>
      <tbody>${g.invitados.map((p) => `<tr>${columnas.map((c) => `<td>${esc(typeof c.valor === 'function' ? c.valor(p) : p[c.valor])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    window.print();
  });
  $('#cq').addEventListener('input', () => {
    const g = guardada();
    const r = L.buscarLocal(g && g.invitados, $('#cq').value);
    $('#cresults').innerHTML = r.map((p, i) => tarjeta(p, i)).join('');
    $('#cresults').dataset.items = JSON.stringify(r);
  });
  $('#cresults').addEventListener('click', (e) => {
    const b = e.target.closest('.res');
    if (!b) return;
    const items = JSON.parse($('#cresults').dataset.items || '[]');
    const p = items[+b.dataset.i];
    if (p) mostrarPase(Object.assign({ encontrado: true }, p), 'manual', true);
  });

  /* ---------------- Instalar como app (PWA) ---------------- */
  let instalar = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; $('#btn-install').hidden = false; });
  $('#btn-install').addEventListener('click', async () => {
    if (!instalar) return;
    instalar.prompt();
    try { await instalar.userChoice; } catch (e) { /* nada */ }
    instalar = null; $('#btn-install').hidden = true;
  });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw-acceso.js', { scope: REGALOS ? './regalos.html' : './acceso.html' }).catch(() => null);
  }

  /* =====================================================================
     SESIÓN
     ===================================================================== */
  async function entrar() {
    const r = await rpc('mi_rol', {});
    if (!r || !ROLES.includes(r.rol)) {
      await sb.auth.signOut();
      throw new Error(REGALOS
        ? 'Tu cuenta no tiene permisos para la entrega de regalos. Pide a los novios el rol de operador de regalos.'
        : 'Tu cuenta no tiene permisos de acceso. Pide a los novios que te asignen el rol de operador.');
    }
    yo = r;
    $('#top-user').textContent = `${r.nombre || r.email} · ${r.rol === 'admin' ? 'Administrador' : REGALOS ? 'Regalos' : 'Operador'}`;
    $('#tabs').hidden = false;
    marcarConexion(true);
    mostrar('v-scan');
    sincronizar(true);
    if (!entrar.timers) {
      entrar.timers = true;
      setInterval(() => { if (online && yo && !yo._offline) sincronizar(true); }, 5 * 60 * 1000);
      setInterval(verificar, 15000);
    }
    try {
      sb.channel(REGALOS ? 'regalos-operador' : 'accesos-operador')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: REGALOS ? 'regalos' : 'accesos' }, () => {
          clearTimeout(entrar.t);
          entrar.t = setTimeout(() => { if (!$('#v-hist').hidden) cargarHistorial(); }, 500);
        })
        .subscribe();
    } catch (e) { /* tiempo real opcional */ }
  }

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#l-btn');
    $('#l-err').textContent = '';
    btn.disabled = true; btn.textContent = 'Entrando…';
    try {
      const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
      if (error) throw new Error(L.esErrorDeRed(error) ? 'Sin conexión. Intenta de nuevo.' : 'Correo o contraseña incorrectos.');
      $('#l-pass').value = '';
      await entrar();
    } catch (err) {
      $('#l-err').textContent = err.message;
    } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
  });

  $('#btn-logout').addEventListener('click', async () => {
    if (!confirm('¿Cerrar sesión? Se borrará de este dispositivo la lista de contingencia.')) return;
    pararCamara();
    ls.del(LS.cont);
    try { await sb.auth.signOut(); } catch (e) { /* sin conexión */ }
    location.reload();
  });

  async function iniciar() {
    if (CFG.modo !== 'supabase' || !SB.url || !SB.anonKey || !window.supabase) {
      $('#v-config').hidden = false;
      $('#net').hidden = true;
      return;
    }
    sb = window.supabase.createClient(SB.url, SB.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'acceso-boda-auth' } });
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && yo) location.reload(); });
    const { data } = await sb.auth.getSession();
    marcarConexion(online);
    if (data && data.session) {
      try { await entrar(); return; }
      catch (e) {
        if (e.red) {
          // Sin conexión al abrir: permite consultar la lista guardada
          yo = { email: data.session.user && data.session.user.email, rol: 'operador', _offline: true };
          $('#top-user').textContent = `${yo.email || ''} · sin conexión`;
          $('#tabs').hidden = false;
          marcarConexion(false);
          mostrar('v-cont');
          entrar.timers = true;
          setInterval(verificar, 15000);
          return;
        }
      }
    }
    $('#v-login').hidden = false;
  }

  iniciar();
})();
