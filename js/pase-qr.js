/* =====================================================================
   PASE DIGITAL CON CÓDIGO QR
   ---------------------------------------------------------------------
   - Dibuja el QR (solo contiene el token aleatorio, nunca datos
     personales) como SVG nítido.
   - Genera el pase como imagen PNG o PDF con el diseño de la boda.
   - Lo comparte por WhatsApp (archivo si el teléfono lo permite; si no,
     un mensaje con el enlace a la invitación).
   Lo usan la invitación (index.html) y el panel (admin/).
   Requiere vendor/qrcode.min.js. No necesitas editar este archivo.
   ===================================================================== */
(function () {
  'use strict';

  const C = window.CONFIG || {};
  const A = C.acceso || {};
  const P = C.paseDigital || {};
  const TZ = C.zonaHoraria || 'America/Mexico_City';
  const PREFIJO = A.prefijoQR || 'MA27';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const joinNames = (arr) => arr.length < 2 ? (arr[0] || '') : `${arr.slice(0, -1).join(', ')} y ${arr[arr.length - 1]}`;

  /* ---------------- Contenido del QR ---------------- */
  // Formato: PREFIJO:TOKEN  (ej. MA27:k7Qm2xPa…). Sin nombres ni cantidades.
  const contenido = (token) => `${PREFIJO}:${token}`;

  function matriz(texto) {
    if (typeof window.qrcode !== 'function') throw new Error('Falta vendor/qrcode.min.js');
    const qr = window.qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    const n = qr.getModuleCount();
    return { n, dark: (r, c) => qr.isDark(r, c) };
  }

  /** SVG del QR con margen de 4 módulos (zona de silencio). */
  function svg(texto, { color = '#252525', fondo = '#FFFFFF', etiqueta = 'Código QR de acceso' } = {}) {
    const m = matriz(texto);
    const q = 4, size = m.n + q * 2;
    let d = '';
    for (let r = 0; r < m.n; r++) {
      for (let c = 0; c < m.n; c++) if (m.dark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
    }
    return `<svg class="qr-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(etiqueta)}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${size}" height="${size}" fill="${fondo}"/><path d="${d}" fill="${color}"/></svg>`;
  }

  /* ---------------- Datos del pase ---------------- */
  const fechaPuntos = () => {
    const p = {};
    new Intl.DateTimeFormat('es-MX', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' })
      .formatToParts(new Date(C.fechaHora)).forEach((x) => { p[x.type] = x.value; });
    return `${p.day} · ${p.month} · ${p.year}`;
  };
  const fechaLarga = () => new Intl.DateTimeFormat('es-MX', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(C.fechaHora));
  const iniciales = () => {
    const n = C.novios || {};
    return [String(n.novia || 'M').charAt(0), String(n.novio || 'A').charAt(0)];
  };

  /**
   * Normaliza los datos de un pase.
   * d: { nombres[], participacion, folio, token, pases, confirmados, estado, qrEstado, muestra }
   */
  function datos(d) {
    const nombres = Array.isArray(d.nombres) ? d.nombres : [String(d.nombres || '')];
    return {
      nombres,
      nombresTexto: joinNames(nombres.filter(Boolean)),
      participacion: d.participacion || 'Invitado',
      folio: d.folio || '—',
      token: d.token || '',
      pases: Math.max(0, parseInt(d.pases, 10) || 0),
      confirmados: Math.max(0, parseInt(d.confirmados, 10) || 0),
      estado: d.estado || 'pendiente',
      qrEstado: d.qrEstado || 'activo',
      muestra: !!d.muestra
    };
  }
  const textoQR = (x) => x.muestra ? `${PREFIJO}:MUESTRA-SIN-VALIDEZ` : contenido(x.token);

  /* ---------------- Imagen del pase (canvas) ---------------- */
  async function fuentes() {
    if (!document.fonts || !document.fonts.load) return;
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('400 64px "Great Vibes"'),
          document.fonts.load('400 30px "Cinzel"'),
          document.fonts.load('500 30px "Cinzel"'),
          document.fonts.load('italic 400 36px "Cormorant Garamond"'),
          document.fonts.load('500 40px "Cormorant Garamond"')
        ]),
        new Promise((r) => setTimeout(r, 2500))
      ]);
    } catch (e) { /* se usan fuentes del sistema */ }
  }

  function espaciado(ctx, texto, x, y, sep) {
    // Texto con espaciado entre letras, centrado en x
    const chars = Array.from(texto);
    const ancho = chars.reduce((n, ch) => n + ctx.measureText(ch).width, 0) + sep * (chars.length - 1);
    let cx = x - ancho / 2;
    const al = ctx.textAlign; ctx.textAlign = 'left';
    chars.forEach((ch) => { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sep; });
    ctx.textAlign = al;
  }

  function ajustar(ctx, texto, max, fuente, inicial, minimo) {
    let t = inicial;
    do { ctx.font = fuente(t); t -= 2; } while (ctx.measureText(texto).width > max && t > minimo);
  }

  function oro(ctx, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#7E6029'); g.addColorStop(.28, '#B8914A'); g.addColorStop(.5, '#E9D29A');
    g.addColorStop(.66, '#C9A65E'); g.addColorStop(1, '#8A6A2F');
    return g;
  }

  /** Dibuja el pase en un canvas de 1080 × 1680 px. */
  async function canvas(d) {
    const x = datos(d);
    await fuentes();
    const W = 1080, H = 1680;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const cx = W / 2;

    // Fondo marfil con viñeta suave
    ctx.fillStyle = '#F8F5EF'; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(cx, H * .42, 200, cx, H * .5, H * .75);
    v.addColorStop(0, 'rgba(255,255,255,.6)'); v.addColorStop(1, 'rgba(230,216,195,.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

    // Marco dorado doble
    ctx.strokeStyle = oro(ctx, 0, 0, W, H); ctx.lineWidth = 6; ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(180,154,103,.7)'; ctx.lineWidth = 2; ctx.strokeRect(58, 58, W - 116, H - 116);
    // Esquinas ornamentales
    ctx.fillStyle = '#B49A67';
    [[58, 58], [W - 58, 58], [58, H - 58], [W - 58, H - 58]].forEach(([px, py]) => {
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore();
    });

    // Banda superior dorada con monograma
    ctx.fillStyle = oro(ctx, 0, 90, W, 330);
    ctx.fillRect(90, 90, W - 180, 250);
    ctx.fillStyle = '#FFFBF0';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const [i1, i2] = iniciales();
    ctx.shadowColor = 'rgba(60,40,10,.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.font = '400 120px "Great Vibes", "Snell Roundhand", cursive';
    ctx.fillText(i1, cx - 92, 238);
    ctx.fillText(i2, cx + 92, 238);
    ctx.font = 'italic 400 54px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('&', cx, 226);
    ctx.font = '500 26px "Cinzel", Georgia, serif';
    espaciado(ctx, fechaPuntos(), cx, 302, 6);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    // Encabezado
    ctx.fillStyle = '#7A6236';
    ctx.font = '500 30px "Cinzel", Georgia, serif';
    espaciado(ctx, 'PASE DE ACCESO', cx, 418, 9);

    // Nombre(s)
    ctx.fillStyle = oro(ctx, 150, 0, W - 150, 0);
    ajustar(ctx, x.nombresTexto, W - 220, (t) => `400 ${t}px "Great Vibes", "Snell Roundhand", cursive`, 92, 44);
    const lineas = partir(ctx, x.nombresTexto, W - 220);
    const lh = parseInt(ctx.font, 10) * 1.05 || 80;
    let ny = 520 - ((lineas.length - 1) * lh) / 2;
    lineas.forEach((l) => { ctx.fillText(l, cx, ny); ny += lh; });

    // QR sobre tarjeta blanca con filete dorado
    // Módulos de tamaño entero y zona de silencio de 4 módulos: lectura confiable
    const m = matriz(textoQR(x));
    const total = m.n + 8, cell = Math.floor(612 / total), lado = cell * total;
    const qx = Math.round(cx - lado / 2), qy = 614 + Math.round((612 - lado) / 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(qx, qy, lado, lado);
    ctx.strokeStyle = oro(ctx, qx, qy, qx + lado, qy + lado); ctx.lineWidth = 4; ctx.strokeRect(qx - 2, qy - 2, lado + 4, lado + 4);
    ctx.fillStyle = '#252525';
    for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) {
      if (m.dark(r, c)) ctx.fillRect(qx + (c + 4) * cell, qy + (r + 4) * cell, cell, cell);
    }

    // Datos
    const celdas = [
      ['Folio', x.folio], ['Fecha', fechaLarga()],
      ['Invitación', x.participacion], ['Pases autorizados', String(x.pases)]
    ];
    const gy = 1290, colW = (W - 200) / 2;
    ctx.strokeStyle = 'rgba(180,154,103,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(110, gy - 50); ctx.lineTo(W - 110, gy - 50); ctx.stroke();
    celdas.forEach(([lbl, val], i) => {
      const colX = 100 + colW * (i % 2) + colW / 2;
      const y = gy + Math.floor(i / 2) * 120;
      ctx.fillStyle = '#7A6236'; ctx.font = '400 21px "Cinzel", Georgia, serif';
      espaciado(ctx, lbl.toUpperCase(), colX, y, 5);
      ctx.fillStyle = '#252525';
      ajustar(ctx, val, colW - 30, (t) => `500 ${t}px "Cormorant Garamond", Georgia, serif`, i === 3 ? 56 : 42, 24);
      ctx.fillText(val, colX, y + (i === 3 ? 58 : 50));
    });
    ctx.beginPath(); ctx.moveTo(110, gy + 200); ctx.lineTo(W - 110, gy + 200); ctx.stroke();

    // Pie
    ctx.fillStyle = '#5C574F';
    ctx.font = 'italic 400 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Presenta este código en la entrada', cx, gy + 262);
    ctx.font = '400 19px "Cinzel", Georgia, serif';
    const n = C.novios || {};
    espaciado(ctx, `${n.novia || ''} & ${n.novio || ''}`.toUpperCase(), cx, gy + 308, 6);

    if (x.muestra) marcaMuestra(ctx, W, H);
    return cv;
  }

  function partir(ctx, texto, max) {
    if (ctx.measureText(texto).width <= max) return [texto];
    const pal = texto.split(' ');
    const out = []; let cur = '';
    pal.forEach((p) => {
      const t = cur ? `${cur} ${p}` : p;
      if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = p; } else cur = t;
    });
    if (cur) out.push(cur);
    return out.slice(0, 2);
  }

  function marcaMuestra(ctx, W, H) {
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 6);
    ctx.fillStyle = 'rgba(155,59,47,.18)';
    ctx.font = '500 150px "Cinzel", Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('MUESTRA', 0, 40);
    ctx.font = '500 34px "Cinzel", Georgia, serif';
    ctx.fillText('SIN VALIDEZ PARA ACCESO', 0, 110);
    ctx.restore();
  }

  const blob = (cv, tipo, q) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen'))), tipo, q));
  const nombreArchivo = (x, ext) => `pase-${String(x.folio || 'boda').replace(/[^A-Za-z0-9-]/g, '')}.${ext}`;

  function descargar(b, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  async function png(d) {
    const x = datos(d);
    const b = await blob(await canvas(x), 'image/png');
    descargar(b, nombreArchivo(x, 'png'));
  }

  /* ---------------- PDF mínimo (una página con la imagen JPEG) ---------------- */
  async function pdfBlob(d) {
    const x = datos(d);
    const cv = await canvas(x);
    const jpg = new Uint8Array(await (await blob(cv, 'image/jpeg', 0.92)).arrayBuffer());
    const Wpt = 396, Hpt = Math.round(Wpt * cv.height / cv.width);   // 5.5 in de ancho
    const enc = new TextEncoder();
    const partes = []; const offsets = []; let largo = 0;
    const add = (p) => { const u = typeof p === 'string' ? enc.encode(p) : p; partes.push(u); largo += u.length; };
    const obj = (n, cuerpo) => { offsets[n] = largo; add(`${n} 0 obj\n`); cuerpo(); add('\nendobj\n'); };
    const contenidoPag = `q ${Wpt} 0 0 ${Hpt} 0 0 cm /Im0 Do Q`;
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${Wpt} ${Hpt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); add(jpg); add('\nendstream'); });
    obj(5, () => add(`<< /Length ${contenidoPag.length} >>\nstream\n${contenidoPag}\nendstream`));
    obj(6, () => add(`<< /Title (Pase ${x.folio}) /Producer (Invitacion de boda) >>`));
    const xref = largo;
    let tabla = 'xref\n0 7\n0000000000 65535 f \n';
    for (let i = 1; i <= 6; i++) tabla += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    add(tabla + `trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(partes, { type: 'application/pdf' });
  }

  async function pdf(d) {
    const x = datos(d);
    descargar(await pdfBlob(x), nombreArchivo(x, 'pdf'));
  }

  /* ---------------- Compartir ---------------- */
  async function compartir(d, enlace) {
    const x = datos(d);
    const n = C.novios || {};
    const texto = `Mi pase de acceso para la boda de ${n.novia} & ${n.novio} · ${fechaLarga()}\nFolio: ${x.folio} · Pases: ${x.pases}`;
    try {
      const b = await blob(await canvas(x), 'image/png');
      const file = new File([b], nombreArchivo(x, 'png'), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Pase de acceso', text: texto });
        return 'archivo';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelado';
    }
    const url = `https://wa.me/?text=${encodeURIComponent(`${texto}${enlace ? `\n\n${enlace}` : ''}`)}`;
    const w = window.open(url, '_blank');
    if (w) w.opener = null; else window.location.href = url;
    return 'enlace';
  }

  /* =====================================================================
     SECCIÓN DENTRO DE LA INVITACIÓN
     ===================================================================== */
  let actual = null;

  /**
   * HTML de la sección. g = invitado normalizado (app.js), pase = datos del
   * servidor (obtener_pase) o null para mostrar la muestra en modo local.
   */
  function seccion(g, pase) {
    if (P.activo === false || !g) return '';
    const muestra = !pase;
    actual = datos({
      nombres: g.nombres, participacion: g.participacion,
      folio: muestra ? 'MA-0000' : pase.folio,
      token: muestra ? '' : pase.qr_token,
      pases: muestra ? g.pases : pase.pases,
      confirmados: muestra ? 0 : pase.confirmados,
      estado: muestra ? 'pendiente' : pase.estado,
      qrEstado: muestra ? 'activo' : pase.qr_estado,
      muestra
    });
    const x = actual;
    const cancelado = !muestra && (x.qrEstado !== 'activo' || !x.token);
    const [i1, i2] = iniciales();
    const nota = muestra
      ? 'Vista de muestra: el código QR real aparecerá cuando la invitación esté conectada al sistema de invitados.'
      : x.estado === 'pendiente' ? 'Recuerda confirmar tu asistencia en la sección anterior.'
      : x.estado === 'rechazado' ? 'Nos indicaste que no podrás asistir. Si cambian tus planes, vuelve a confirmar.'
      : '';
    return `
    <section class="section qrsec" id="pase-digital" aria-labelledby="qrsec-title">
      <div class="container">
        <div class="sec-head reveal">
          <p class="eyebrow">${esc(P.etiqueta || 'Tu pase de acceso')}</p>
          <h2 class="sec-title" id="qrsec-title">${esc(P.titulo || 'Pase digital')}</h2>
          <svg class="ornament" viewBox="0 0 200 16" aria-hidden="true"><path class="draw" pathLength="100" d="M84 8H4"/><path class="draw" pathLength="100" d="M116 8h80"/><circle cx="90" cy="8" r="1.6"/><circle cx="110" cy="8" r="1.6"/><path class="gem" d="M100 2l6 6-6 6-6-6z"/></svg>
        </div>
        ${P.mensaje ? `<p class="lead reveal">${esc(P.mensaje)}</p>` : ''}
        <article class="qrpass reveal${muestra ? ' qrpass--muestra' : ''}" aria-label="Pase de acceso de ${esc(x.nombresTexto)}">
          <header class="qrpass__band">
            <span class="qrpass__mono" aria-hidden="true">${esc(i1)}<i>&amp;</i>${esc(i2)}</span>
            <span class="qrpass__date">${esc(fechaPuntos())}</span>
          </header>
          <p class="qrpass__label">Pase de acceso</p>
          <p class="qrpass__name">${esc(x.nombresTexto)}</p>
          <div class="qrpass__qr">
            ${cancelado
              ? '<p class="qrpass__void">Este pase fue cancelado.<br>Comunícate con los novios.</p>'
              : svg(textoQR(x), { etiqueta: `Código QR de acceso, folio ${x.folio}` })}
          </div>
          <dl class="qrpass__meta">
            <div><dt>Folio</dt><dd>${esc(x.folio)}</dd></div>
            <div><dt>Fecha</dt><dd>${esc(fechaLarga())}</dd></div>
            <div><dt>Invitación</dt><dd>${esc(x.participacion)}</dd></div>
            <div><dt>Pases autorizados</dt><dd class="qrpass__num">${x.pases}</dd></div>
          </dl>
          <p class="qrpass__foot">Presenta este código en la entrada</p>
          ${muestra ? '<span class="qrpass__stamp" aria-hidden="true">Muestra</span>' : ''}
        </article>
        ${nota ? `<p class="qrpass__hint reveal">${esc(nota)}</p>` : ''}
        ${cancelado ? '' : `
        <div class="qrpass__actions reveal">
          <button type="button" class="btn btn--gold" data-pase="png">Descargar imagen</button>
          <button type="button" class="btn btn--line" data-pase="pdf">Descargar PDF</button>
          <button type="button" class="btn btn--dark" data-pase="wa"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.4-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.5"/></svg>Compartir por WhatsApp</button>
        </div>
        <p class="qrpass__status" id="qrpass-status" role="status" aria-live="polite"></p>`}
      </div>
    </section>`;
  }

  function iniciar() {
    const sec = document.getElementById('pase-digital');
    if (!sec || !actual) return;
    const st = document.getElementById('qrpass-status');
    sec.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pase]');
      if (!b || b.disabled) return;
      b.disabled = true;
      if (st) st.textContent = 'Preparando tu pase…';
      try {
        if (b.dataset.pase === 'png') { await png(actual); if (st) st.textContent = 'Imagen descargada.'; }
        if (b.dataset.pase === 'pdf') { await pdf(actual); if (st) st.textContent = 'PDF descargado.'; }
        if (b.dataset.pase === 'wa') {
          const u = new URL(window.location.href); u.hash = 'pase-digital';
          const r = await compartir(actual, u.href);
          if (st) st.textContent = r === 'cancelado' ? '' : 'Listo para compartir.';
        }
      } catch (err) {
        if (st) st.textContent = `No se pudo completar: ${err.message}`;
      } finally { b.disabled = false; }
    });
  }

  window.PaseQR = { contenido, svg, canvas, png, pdf, pdfBlob, compartir, datos, seccion, iniciar, prefijo: PREFIJO };
})();
