/* =====================================================================
   Invitación de boda · Lógica
   No necesitas editar este archivo: todo el contenido viene de config.js
   ===================================================================== */
(function () {
  'use strict';

  const C = window.CONFIG;
  if (!C) { console.error('No se encontró CONFIG. Revisa js/config.js'); return; }

  const TZ = C.zonaHoraria || 'America/Mexico_City';
  const WEDDING = new Date(C.fechaHora);
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const on = (k) => !C.secciones || C.secciones[k] !== false;

  /* ---------------- Iconos SVG (trazo fino) ---------------- */
  const ICONS = {
    iglesia: '<path d="M12 2v4M10 4h4M6 22V11l6-5 6 5v11M3 22h18M10 22v-5a2 2 0 0 1 4 0v5"/>',
    cruz: '<path d="M12 3v18M7 8h10"/>',
    anillos: '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M10 6l2-3 2 3"/>',
    copa: '<path d="M7 3h10l-1 6a4 4 0 0 1-8 0L7 3zM12 13v8M8 21h8"/>',
    corazon: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    cena: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="3.5"/><path d="M2.5 5v14M21.5 5v14"/>',
    musica: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    estrella: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5l-5.3 2.9 1.2-6-4.5-4.1 6-.7z"/>',
    regalo: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
    camara: '<rect x="3" y="7" width="18" height="13" rx="1"/><circle cx="12" cy="13.5" r="3.5"/><path d="M9 7l1.5-3h3L15 7"/>',
    pastel: '<path d="M4 21h16M5 21v-7h14v7M7 14v-3h10v3M12 11V7M12 4.5v.5"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sobre: '<rect x="3" y="6" width="18" height="13"/><path d="M3 7l9 7 9-7"/>',
    ubicacion: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    copiar: '<rect x="9" y="9" width="11" height="11"/><path d="M5 15V4h11"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    whatsapp: '<path d="M4 20l1.4-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.5"/>',
    izq: '<path d="M15 5l-7 7 7 7"/>',
    der: '<path d="M9 5l7 7-7 7"/>',
    cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
    flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    lazo: '<path d="M12 12c-2.2-3-6.5-3.6-7.5-.6S7 16.5 12 12zm0 0c2.2-3 6.5-3.6 7.5-.6S17 16.5 12 12z"/><path d="M10.5 13.5l-3 7M13.5 13.5l3 7"/>',
    arras: '<ellipse cx="12" cy="7" rx="6" ry="2.2"/><path d="M6 7v3c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2V7M6 10v3c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-3M6 13v3c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-3"/>',
    velacion: '<path d="M9 21V11h6v10M7 21h10M12 11V9"/><path d="M12 9c-1.6-1.4-1.4-3.4 0-6 1.4 2.6 1.6 4.6 0 6z"/>',
    biblia: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M12 6.5v5M10 8.5h4"/>',
    rosario: '<circle cx="12" cy="8" r="5"/><path d="M12 13v8M9.5 17.5h5"/>',
    ramo: '<circle cx="12" cy="6" r="2.4"/><circle cx="8" cy="8.5" r="2.4"/><circle cx="16" cy="8.5" r="2.4"/><path d="M8 11l4 10 4-10M12 9v12M9.5 15.5h5"/>',
    banda: '<path d="M4 9l9-4v14l-9-4z"/><path d="M13 8h4a3 3 0 0 1 0 6h-4M4 9v6"/><path d="M19.5 6.5l1.5-1.5M19.5 15.5l1.5 1.5"/>',
    madrina: '<path d="M12 3c1.5 2.5 1.5 4.5 0 6-1.5-1.5-1.5-3.5 0-6zM12 9c2.5-1.5 4.5-1.5 6 0-1.5 1.5-3.5 1.5-6 0zM12 9c-2.5-1.5-4.5-1.5-6 0 1.5 1.5 3.5 1.5 6 0z"/><path d="M12 9v12M9 17c1.5 0 3 1 3 3M15 15c-1.5 0-3 1-3 3"/>',
    familia: '<path d="M9 18s-5-3.2-5-7a2.8 2.8 0 0 1 5-1.8A2.8 2.8 0 0 1 14 11c0 3.8-5 7-5 7z"/><path d="M14.5 8.3A2.8 2.8 0 0 1 20 10c0 3.8-5 7-5 7"/>'
  };
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.estrella}</svg>`;

  const ornament = (light) => `<svg class="ornament${light ? ' ornament--light' : ''}" viewBox="0 0 200 16" aria-hidden="true"><path class="draw" pathLength="100" d="M84 8H4"/><path class="draw" pathLength="100" d="M116 8h80"/><circle cx="90" cy="8" r="1.6"/><circle cx="110" cy="8" r="1.6"/><path class="gem" d="M100 2l6 6-6 6-6-6z"/></svg>`;

  /* ---------------- Fechas (zona horaria del centro de México) ---------------- */
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fmt = (d, o) => new Intl.DateTimeFormat('es-MX', Object.assign({ timeZone: TZ }, o)).format(d);
  const fmtLong = (d) => cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', ''));
  const fmtDay = (d) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' });
  const fmtDots = (d) => {
    const p = {};
    new Intl.DateTimeFormat('es-MX', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(d).forEach((x) => { p[x.type] = x.value; });
    return `${p.day} · ${p.month} · ${p.year}`;
  };
  const fmtHora = (hhmm) => {
    const [h, m] = String(hhmm).split(':').map(Number);
    return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
  };

  /* ---------------- Imágenes con marcador de posición ---------------- */
  const fileLabel = (src, desc) => `${String(src).split('/').pop()} · ${desc || 'fotografía'}`;
  const media = (src, alt, desc, { cls = '', lazy = true, dark = false, style = '' } = {}) =>
    `<div class="media${dark ? ' media--dark' : ''} ${cls}" data-label="${esc(fileLabel(src, desc))}"${style ? ` style="${style}"` : ''}><img src="${esc(src)}" alt="${esc(alt)}" ${lazy ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"${style ? ` style="${style}"` : ''}></div>`;

  function bindImages(root) {
    $$('.media img', root).forEach((img) => {
      const ok = () => img.classList.add('is-loaded');
      const fail = () => img.classList.add('is-missing');
      img.addEventListener('load', ok);
      img.addEventListener('error', fail);
      if (img.complete && img.getAttribute('src')) (img.naturalWidth ? ok : fail)();
    });
  }

  const DECOR = (C.decoracion && C.decoracion.activa !== false) ? C.decoracion : null;
  const frame = () => DECOR ? `<div class="sec-frame" aria-hidden="true"><img class="sec-frame__top" src="${esc(DECOR.superior)}" alt="" loading="lazy" decoding="async"><span class="sec-frame__side sec-frame__side--l"></span><span class="sec-frame__side sec-frame__side--r"></span><img class="sec-frame__bottom" src="${esc(DECOR.inferior)}" alt="" loading="lazy" decoding="async"></div>` : '';
  const deco = () => DECOR ? ' has-corners' : '';

  /* ---------------- Invitado personalizado (?invitado=CÓDIGO) ----------------
     Los datos llegan desde js/datos.js (archivo local o Supabase). */
  const joinNames = (arr) => arr.length < 2 ? (arr[0] || '') : `${arr.slice(0, -1).join(', ')} y ${arr[arr.length - 1]}`;
  const CODE = (() => { try { return (new URLSearchParams(window.location.search).get('invitado') || '').trim(); } catch (e) { return ''; } })();
  function normalizeGuest(g) {
    if (!g || g.activo === false) return null;
    const D = window.INVITADOS || {};
    const tipos = D.tipos || {};
    const t = tipos[g.tipo] || tipos.general || {};
    const nombres = (Array.isArray(g.nombres) ? g.nombres : [g.nombres]).filter(Boolean).map(String);
    if (!nombres.length) return null;
    const nombresTexto = joinNames(nombres);
    const fill = (s) => String(s || '').replace(/\{nombres\}/g, nombresTexto).replace(/\{novia\}/g, C.novios.novia).replace(/\{novio\}/g, C.novios.novio);
    return {
      id: String(g.id),
      nombres, nombresTexto,
      saludo: g.saludo || t.saludo || (nombres.length > 1 ? 'Queridos' : 'Querido(a)'),
      titulo: fill(g.titulo || t.titulo),
      mensaje: fill(g.mensaje || t.mensaje),
      participacion: g.participacion || t.participacion || 'Invitado',
      icono: g.icono || t.icono || 'estrella',
      imagen: g.imagen || '',
      pases: Math.max(0, parseInt(g.pases, 10) || 0),
      textos: D.seccion || {}
    };
  }
  let G = null;

  const head = (eyebrow, title) => `<div class="sec-head reveal"><p class="eyebrow">${esc(eyebrow)}</p><h2 class="sec-title">${esc(title)}</h2>${ornament()}</div>`;

  /* =====================================================================
     SECCIONES
     ===================================================================== */
  function renderWelcome() {
    const b = C.bienvenida;
    const bg = `background-image:url('${esc(b.imagenSobre)}'), var(--marble)`;
    $('#welcome').innerHTML = `
      <div class="gate" id="envelope" aria-hidden="true">
        <div class="gate__inside" style="background-image:url('${esc(b.marcoInterior)}'), var(--marble)">${b.imagenIniciales ? `<span class="gate__mono"><img src="${esc(b.imagenIniciales)}" alt=""><img class="gate__mono-shine" src="${esc(b.imagenIniciales)}" alt=""></span>` : `<span class="gate__script">${esc(C.novios.iniciales)}</span><small>${fmtDots(WEDDING)}</small>`}</div>
        <div class="gate__door gate__door--l" style="${bg}"></div>
        <div class="gate__door gate__door--r" style="${bg}"></div>
        <div class="gate__ribbon gate__ribbon--l" style="background-image:url('${esc(b.imagenListones)}')"></div>
        <div class="gate__ribbon gate__ribbon--r" style="background-image:url('${esc(b.imagenListones)}')"></div>
        <div class="gate__seal" style="background-image:url('${esc(b.imagenSello || b.imagenSobre)}')"></div>
      </div>
      <div class="welcome__caption">
        ${G ? `<p class="welcome__guest">${esc(G.nombresTexto)}</p>` : ''}
        <p class="welcome__title">${esc(b.texto)}</p>
        <p class="welcome__note">${esc(b.indicacion)}</p>
      </div>
      <button type="button" id="open-btn" class="sr-only">${esc(b.indicacion)}</button>`;
  }

  function renderHero() {
    const p = C.portada, n = C.novios;
    return `
    <header class="hero" id="inicio">
      <div class="hero__media" data-parallax>${media(p.foto, p.textoAlternativo, 'fotografía principal de los novios', { lazy: false, dark: true, style: `width:100%;height:100%;object-position:${esc(p.enfoque || 'center')}` })}</div>
      <div class="hero__veil"></div>
      <div class="hero__portrait hero-in" style="--d:.3s"><div class="arch-frame">${media(p.foto, p.textoAlternativo, 'fotografía principal', { cls: 'arch', lazy: false, style: `object-position:${esc(p.enfoque || 'center')}` })}</div></div>
      <div class="hero__frame" aria-hidden="true"></div>
      <div class="hero__content">
        <p class="eyebrow hero-in" style="--d:.2s">${esc(p.etiqueta)}</p>
        ${p.imagenNombres ? `
        <h1 class="hero__art">
          <span class="sr-only">${esc(n.novia)} y ${esc(n.novio)}</span>
          <span class="names-art" aria-hidden="true">
            <img class="names-art__img" src="${esc(p.imagenNombres)}" alt="" fetchpriority="high" decoding="async">
            <img class="names-art__shine" src="${esc(p.imagenNombres)}" alt="" decoding="async">
            <i class="spark" style="left:27%;top:4%;--t:0s"></i>
            <i class="spark" style="left:76%;top:3%;--t:.9s"></i>
            <i class="spark" style="left:36%;top:55%;--t:1.7s"></i>
            <i class="spark" style="left:51%;top:66%;--t:2.4s"></i>
            <i class="spark" style="left:97%;top:52%;--t:3.1s"></i>
          </span>
        </h1>` : `<h1 class="hero__names hero-in" style="--d:.45s"><span>${esc(n.novia)}</span><span class="amp">&amp;</span><span>${esc(n.novio)}</span></h1>`}
        <div class="hero-in" style="--d:.75s">${ornament(true)}</div>
        <p class="hero__date hero-in" style="--d:.9s">${fmtLong(WEDDING)}</p>
        <p class="hero__place hero-in" style="--d:1.05s">${esc(p.ciudad)}</p>
      </div>
      <a class="scroll-cue" href="#${G ? 'honor' : on('invitacion') ? 'invitacion' : 'contenido'}"><span>${esc(p.indicador)}</span><i></i></a>
    </header><div id="contenido"></div>`;
  }

  function renderHonor() {
    const t = G.textos, cl = C.bienvenida || {};
    return `
    <section class="section tinted honor" id="honor" aria-labelledby="honor-title">
      <div class="narrow">
        <article class="honor__card marble reveal">
          <span class="honor__corner honor__corner--tl" aria-hidden="true"></span><span class="honor__corner honor__corner--tr" aria-hidden="true"></span><span class="honor__corner honor__corner--bl" aria-hidden="true"></span><span class="honor__corner honor__corner--br" aria-hidden="true"></span>
          <div class="honor__medal${G.imagen ? ' honor__medal--photo' : ''}" aria-hidden="true">
            ${G.imagen ? `<img src="${esc(G.imagen)}" alt="" loading="lazy" decoding="async">` : icon(G.icono)}
            <i class="spark" style="left:4%;top:14%;--t:.3s"></i>
            <i class="spark" style="left:98%;top:30%;--t:1.5s"></i>
            <i class="spark" style="left:80%;top:100%;--t:2.6s"></i>
          </div>
          <p class="eyebrow">${esc(t.etiqueta)}</p>
          <h2 class="sec-title honor__title" id="honor-title">${esc(G.titulo)}</h2>
          ${ornament()}
          <p class="honor__greet">${esc(G.saludo)} ${esc(G.nombresTexto)}:</p>
          <p class="honor__msg">${esc(G.mensaje)}</p>
          <p class="honor__sign"><span>${esc(t.despedida)}</span><span class="honor__couple">${esc(C.novios.novia)} y ${esc(C.novios.novio)}</span></p>
          ${cl.imagenIniciales ? `<img class="honor__mono" src="${esc(cl.imagenIniciales)}" alt="${esc(C.novios.iniciales)} · ${fmtDots(WEDDING)}" loading="lazy" decoding="async">` : `<p class="honor__initials">${esc(C.novios.iniciales)}</p><p class="honor__date">${fmtDots(WEDDING)}</p>`}
        </article>
      </div>
    </section>`;
  }

  function renderInvite() {
    const i = C.invitacion, f = C.familia;
    const names = (arr) => arr.map(esc).join('<br>');
    return `
    <section class="section marble${deco()}" id="invitacion">
      ${frame()}
      <div class="narrow">
        ${head(i.etiqueta, i.titulo)}
        ${i.imagen && i.imagen.src ? `<div class="invite__statue reveal"><div class="arch-frame" style="max-width:520px">${media(i.imagen.src, i.imagen.alt, 'escultura de los novios', { cls: 'arch arch--statue' })}</div></div>` : ''}
        <p class="lead reveal">${esc(i.mensaje)}</p>
        <div class="parents reveal">
          <div><p class="label">Padres de la novia</p><p class="parents__names">${names(f.padresNovia)}</p></div>
          <div class="parents__sep">${icon('cruz')}</div>
          <div><p class="label">Padres del novio</p><p class="parents__names">${names(f.padresNovio)}</p></div>
        </div>
        ${i.cita && i.cita.texto ? `<figure class="quote reveal">${icon('cruz')}<blockquote>«${esc(i.cita.texto)}»</blockquote><figcaption>${esc(i.cita.referencia)}</figcaption></figure>` : ''}
        ${f.padrinos && f.padrinos.length ? `<div class="sponsors reveal">${f.padrinos.map((p) => `<div><p class="label">${esc(p.rol)}</p><p>${names(p.nombres)}</p></div>`).join('')}</div>` : ''}
        ${i.mensajePersonal ? `<p class="personal reveal">${esc(i.mensajePersonal)}</p>` : ''}
      </div>
    </section>`;
  }

  function renderCountdown() {
    const c = C.cuentaRegresiva;
    const box = (k, l) => `<div class="cd"><span class="cd__n" data-cd="${k}">00</span><span class="cd__l">${l}</span></div>`;
    return `
    <section class="section section--count" id="cuenta">
      <div class="container">
        <div class="sec-head reveal" style="margin-bottom:36px"><p class="eyebrow">${esc(c.etiqueta)}</p><h2 class="sec-title">${esc(c.titulo)}</h2></div>
        <div class="countdown reveal" role="timer" aria-live="off">${box('d', 'Días')}${box('h', 'Horas')}${box('m', 'Minutos')}${box('s', 'Segundos')}</div>
        <p class="cd-done" hidden>${esc(c.mensajeFinal)}</p>
        <p class="cd-date reveal">${fmtLong(WEDDING)}</p>
      </div>
    </section>`;
  }

  function renderVenue(d, id, ic, extra) {
    return `
    <section class="section${extra.tinted ? ' tinted' : ''}" id="${id}">
      <div class="container venue__grid${extra.reverse ? ' venue__grid--rev' : ''}">
        <div class="venue__media reveal"><div class="arch-frame">${media(d.foto, d.textoAlternativo, extra.desc, { cls: 'arch', style: d.enfoque ? `object-position:${esc(d.enfoque)}` : '' })}</div></div>
        <div class="venue__info reveal">
          <span class="venue__icon">${icon(ic)}</span>
          <p class="eyebrow">${esc(d.etiqueta)}</p>
          <h2 class="venue__name">${esc(d.lugar)}</h2>
          ${ornament()}
          <dl class="venue__meta">
            ${extra.fecha ? `<div><dt>Fecha</dt><dd>${fmtLong(WEDDING)}</dd></div>` : ''}
            <div><dt>Hora</dt><dd>${fmtHora(d.hora)}</dd></div>
            <div><dt>Dirección</dt><dd>${esc(d.direccion)}</dd></div>
          </dl>
          <a class="btn btn--gold" href="${esc(d.mapa)}" target="_blank" rel="noopener">${icon('ubicacion')}${esc(d.boton)}</a>
        </div>
      </div>
    </section>`;
  }

  function renderItinerary() {
    const it = C.itinerario;
    return `
    <section class="section marble${deco()}" id="itinerario">
      ${frame()}
      <div class="container">
        ${head(it.etiqueta, it.titulo)}
        <ol class="timeline">
          ${it.actividades.map((a) => `
          <li class="tl reveal">
            <div class="tl__time">${esc(a.hora)}</div>
            <div class="tl__dot">${icon(a.icono)}</div>
            <div class="tl__body"><h3>${esc(a.titulo)}</h3>${a.descripcion ? `<p>${esc(a.descripcion)}</p>` : ''}</div>
          </li>`).join('')}
        </ol>
      </div>
    </section>`;
  }

  function renderGallery() {
    const g = C.galeria;
    return `
    <section class="section gallery" id="galeria">
      <div class="container">${head(g.etiqueta, g.titulo)}</div>
      <div class="gallery__wrap reveal">
        <button type="button" class="gal-nav gal-nav--prev" aria-label="Fotografía anterior">${icon('izq')}</button>
        <div class="gallery__track" tabindex="0" aria-label="Galería de fotografías">
          ${g.fotos.map((f, i) => `
          <figure class="gal-item gal-item--${f.orientacion === 'horizontal' ? 'h' : 'v'}">
            <button type="button" class="gal-btn" data-index="${i}" aria-label="Ver fotografía ${i + 1} en pantalla completa">${media(f.src, f.alt, f.orientacion)}</button>
          </figure>`).join('')}
        </div>
        <button type="button" class="gal-nav gal-nav--next" aria-label="Fotografía siguiente">${icon('der')}</button>
      </div>
      <div class="gallery__foot">
        <div class="gallery__progress"><div class="gallery__bar"></div></div>
        <p class="gallery__hint">${esc(g.indicacion)}</p>
      </div>
    </section>`;
  }

  function renderDress() {
    const v = C.vestimenta;
    const sw = (c) => `<li class="swatch"><span style="background:${esc(c.hex)}"></span>${esc(c.nombre)}</li>`;
    const il = v.ilustraciones;
    return `
    <section class="section tinted${deco()}" id="vestimenta">
      ${frame()}
      <div class="narrow">
        ${head(v.etiqueta, v.tipo)}
        ${v.descripcion ? `<p class="lead reveal" style="margin-bottom:0">${esc(v.descripcion)}</p>` : ''}
        ${il && il.activa ? `<div class="dress__figs reveal" style="margin-top:48px">${media(il.ella, 'Referencia de vestimenta para damas', 'damas')}${media(il.el, 'Referencia de vestimenta para caballeros', 'caballeros')}</div>` : ''}
        ${v.coloresSugeridos && v.coloresSugeridos.length ? `<div class="dress__block reveal"><p class="label">Colores sugeridos</p><ul class="swatches">${v.coloresSugeridos.map(sw).join('')}</ul></div>` : ''}
        ${v.coloresReservados && v.coloresReservados.colores.length ? `<div class="dress__block reveal"${v.descripcion ? '' : ' style="margin-top:0"'}>${v.coloresReservados.titulo === '' ? '' : `<p class="label">${esc(v.coloresReservados.titulo || 'Reservados para la novia')}</p>`}<ul class="swatches swatches--reserved">${v.coloresReservados.colores.map(sw).join('')}</ul><p class="dress__note">${esc(v.coloresReservados.nota)}</p></div>` : ''}
      </div>
    </section>`;
  }

  function renderGifts() {
    const r = C.regalos, b = r.banco;
    const row = (label, value) => value ? `<div class="bank__row"><div><dt>${label}</dt><dd>${esc(value)}</dd></div><button type="button" class="copy-btn" data-copy="${esc(String(value).replace(/\s/g, ''))}" aria-label="Copiar ${label}">${icon('copiar')}Copiar</button></div>` : '';
    const all = b ? [`Titular: ${b.titular}`, `Banco: ${b.banco}`, `CLABE: ${b.clabe}`, `Cuenta: ${b.cuenta}`, `Concepto: ${b.concepto}`].join('\n') : '';
    return `
    <section class="section marble" id="regalos">
      <div class="container">
        ${head(r.etiqueta, r.titulo)}
        <p class="lead reveal">${esc(r.mensaje)}</p>
        <div class="gifts__grid reveal">
          ${(r.mesas || []).map((m) => `<a class="gift-card" href="${esc(m.url)}" target="_blank" rel="noopener">${icon('regalo')}<span class="gift-card__name">${esc(m.nombre)}</span><span class="gift-card__meta">${esc(m.detalle)}</span><span class="gift-card__cta">Ver mesa</span></a>`).join('')}
          ${r.sobres && r.sobres.activa ? `<div class="gift-card">${icon('sobre')}<span class="gift-card__name">${esc(r.sobres.titulo)}</span><span class="gift-card__meta">${esc(r.sobres.texto)}</span></div>` : ''}
        </div>
        ${b && b.activa ? `
        <div class="bank reveal">
          <h3 class="bank__title">${esc(b.titulo)}</h3>
          <dl>${row('Titular', b.titular)}${row('Banco', b.banco)}${row('CLABE', b.clabe)}${row('Cuenta', b.cuenta)}${row('Concepto', b.concepto)}</dl>
          <button type="button" class="btn btn--line btn--block" data-copy="${esc(all)}">${icon('copiar')}Copiar todos los datos</button>
        </div>` : ''}
      </div>
    </section>`;
  }

  /* ---------- Pase de acceso (dentro de la confirmación) ---------- */
  function passText(n) {
    const t = (G && G.textos) || {};
    const tpl = n === 1
      ? (t.textoPase || 'Hemos reservado especialmente para ti {pases} pase de acceso')
      : (t.textoPases || 'Hemos reservado especialmente para ustedes {pases} pases de acceso');
    return tpl.replace(/\{pases\}/g, n);
  }

  function renderPass() {
    const P = G.pases;
    return `
        <div class="pass reveal${P > 1 ? ' pass--stack' : ''}">
          <div class="pass__ticket">
            <div class="pass__stub" aria-hidden="true">
              <span class="pass__mono"><span>M</span><span class="pass__amp">&amp;</span><span>A</span></span>
              <span class="pass__stub-date">${fmtDots(WEDDING)}</span>
            </div>
            <div class="pass__body">
              <p class="pass__label">Pase de acceso</p>
              <p class="pass__name">${esc(G.nombresTexto)}</p>
              <p class="pass__count" aria-label="${P} ${P === 1 ? 'pase' : 'pases'}"><span class="pass__num" data-count="${P}" aria-hidden="true">${P}</span><span class="pass__unit" aria-hidden="true">${P === 1 ? 'pase' : 'pases'}</span></p>
              <p class="pass__text">${esc(passText(P))}</p>
              <p class="pass__meta">${esc(G.participacion)}</p>
            </div>
            <span class="pass__sheen" aria-hidden="true"></span>
          </div>
        </div>`;
  }

  function renderRsvp() {
    const r = C.confirmacion;
    const P = G ? G.pases : 0;
    const many = P > 1;
    const max = Math.max(0, parseInt(r.maxAcompanantes, 10) || 0);
    const opts = Array.from({ length: max + 1 }, (_, n) => `<option value="${n}">${n === 0 ? 'Solo yo' : n}</option>`).join('');
    return `
    <section class="section${deco()}" id="confirmacion">
      ${frame()}
      <div class="container">
        ${head(r.etiqueta, r.titulo)}
        <p class="lead reveal">${esc(r.mensaje)}</p>
        <p class="deadline reveal">Confirma antes del <strong>${fmtDay(new Date(r.fechaLimite))}</strong></p>
        ${P ? renderPass() : ''}
        <form class="rsvp-form reveal" id="rsvp-form" novalidate>
          <div class="field" data-field="nombre">
            <label class="field__label" for="rsvp-nombre">Nombre completo</label>
            <input class="input" id="rsvp-nombre" name="nombre" type="text" autocomplete="name" maxlength="120" aria-describedby="err-nombre"${G ? ` value="${esc(G.nombresTexto)}"` : ''}>
            ${G ? `<p class="field__hint">Invitación para: ${esc(G.participacion)}</p>` : ''}
            <p class="field__err" id="err-nombre" aria-live="polite"></p>
          </div>
          <fieldset class="field" data-field="asistencia" aria-describedby="err-asistencia">
            <legend class="field__label" style="margin-bottom:8px">${many ? '¿Nos acompañarán?' : '¿Nos acompañarás?'}</legend>
            <div class="choice">
              <label class="choice__opt"><input type="radio" name="asistencia" value="si">${many ? 'Sí, asistiremos' : 'Sí, asistiré'}</label>
              <label class="choice__opt"><input type="radio" name="asistencia" value="no">${many ? 'No podremos asistir' : 'No podré asistir'}</label>
            </div>
            <p class="field__err" id="err-asistencia" aria-live="polite"></p>
          </fieldset>
          ${many ? `
          <div class="field" data-field="personas" id="rsvp-guests" hidden>
            <span class="field__label" id="lbl-personas">¿Cuántos asistirán?</span>
            <div class="stepper" role="group" aria-labelledby="lbl-personas">
              <button type="button" class="stepper__btn" data-step="-1" aria-label="Una persona menos">&minus;</button>
              <output class="stepper__val" id="rsvp-personas-out" aria-live="polite">${P}</output>
              <button type="button" class="stepper__btn" data-step="1" aria-label="Una persona más">+</button>
            </div>
            <input type="hidden" name="personas" id="rsvp-personas" value="${P}">
            <div class="stepper__foot">
              <p class="field__hint" id="rsvp-personas-hint">Todos los pases confirmados</p>
              <button type="button" class="link-btn" data-all>Confirmar los ${P} pases</button>
            </div>
            <p class="field__err" id="err-personas" aria-live="polite"></p>
          </div>
          <div class="field" data-field="asistentes" id="rsvp-names" hidden>
            <label class="field__label" for="rsvp-asistentes">Nombres de quienes asistirán <span style="text-transform:none;letter-spacing:0;font-family:var(--f-sans);color:var(--gris)">(opcional)</span></label>
            <textarea class="input" id="rsvp-asistentes" name="asistentes" maxlength="400" rows="3" placeholder="Ej. Ana López, Luis López"></textarea>
          </div>` : (!P && max > 0) ? `
          <div class="field" data-field="acompanantes" id="rsvp-guests" hidden>
            <label class="field__label" for="rsvp-acomp">Número de acompañantes</label>
            <select class="input" id="rsvp-acomp" name="acompanantes">${opts}</select>
            <p class="field__hint">Sin contarte a ti. Máximo ${max}.</p>
            <p class="field__err" id="err-acompanantes" aria-live="polite"></p>
          </div>` : ''}
          <div class="field" data-field="mensaje">
            <label class="field__label" for="rsvp-msg">Mensaje para los novios <span style="text-transform:none;letter-spacing:0;font-family:var(--f-sans);color:var(--gris)">(opcional)</span></label>
            <textarea class="input" id="rsvp-msg" name="mensaje" maxlength="500" rows="4"></textarea>
          </div>
          <button type="submit" class="btn btn--dark btn--block">${icon('whatsapp')}Confirmar por WhatsApp</button>
          <p class="form-note" id="rsvp-note" aria-live="polite">Se abrirá WhatsApp con tu mensaje listo. Tu confirmación quedará registrada cuando lo envíes desde ahí.</p>
        </form>
        <p class="rsvp-closed" id="rsvp-closed" hidden>${esc(r.mensajeCerrado)}</p>
      </div>
    </section>`;
  }

  function renderFooter() {
    const n = C.novios, c = C.cierre;
    return `
    <footer class="footer">
      ${c.imagenMonograma ? `
      <div class="crest reveal" role="img" aria-label="Monograma ${esc(n.iniciales)}">
        <span class="crest__rays"></span>
        <span class="crest__glow"></span>
        <img class="crest__img" src="${esc(c.imagenMonograma)}" alt="" loading="lazy" decoding="async">
        <img class="crest__shine" src="${esc(c.imagenMonograma)}" alt="" loading="lazy" decoding="async">
        <i class="spark" style="left:36%;top:2%;--t:.4s"></i>
        <i class="spark" style="left:64%;top:2%;--t:1.6s"></i>
        <i class="spark" style="left:42%;top:36%;--t:2.6s"></i>
        <i class="spark" style="left:50%;top:74%;--t:3.4s"></i>
      </div>` : `<div class="monogram reveal">${esc(n.inicialesSello)}</div>`}
      <p class="footer__title reveal">${esc(c.titulo)}</p>
      <p class="footer__msg reveal">${esc(c.mensaje)}</p>
      ${n.hashtag ? `<p class="footer__tag">${esc(n.hashtag)}</p>` : ''}
      <p class="footer__date">${fmtDots(WEDDING)}</p>
    </footer>`;
  }

  /* =====================================================================
     COMPORTAMIENTO
     ===================================================================== */
  function applyTheme() {
    const t = C.tema || {}, s = document.documentElement.style;
    const cm = { marfil: '--marfil', champagne: '--champagne', dorado: '--dorado', doradoTexto: '--dorado-texto', marmol: '--marmol', negro: '--negro' };
    const fm = { titulos: '--f-serif', mayusculas: '--f-caps', caligrafia: '--f-script', interfaz: '--f-sans' };
    Object.entries(t.colores || {}).forEach(([k, v]) => cm[k] && s.setProperty(cm[k], v));
    Object.entries(t.fuentes || {}).forEach(([k, v]) => fm[k] && s.setProperty(fm[k], v));
    if (C.meta) {
      document.title = C.meta.titulo || document.title;
      const tc = $('meta[name="theme-color"]');
      if (tc && C.meta.colorNavegador) tc.setAttribute('content', C.meta.colorNavegador);
    }
  }

  function initReveal() {
    const els = $$('.reveal');
    if (REDUCED || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-visible')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  }

  function initParallax() {
    const el = $('[data-parallax]');
    if (!el || REDUCED) return;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      if (y < window.innerHeight * 1.3) el.style.transform = `translate3d(0, ${(y * 0.28).toFixed(1)}px, 0)`;
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  }

  function initCountdown() {
    const root = $('#cuenta');
    if (!root) return;
    const el = { d: $('[data-cd="d"]', root), h: $('[data-cd="h"]', root), m: $('[data-cd="m"]', root), s: $('[data-cd="s"]', root) };
    const pad = (n) => String(n).padStart(2, '0');
    const set = (node, v) => { if (node.textContent !== v) node.textContent = v; };
    let timer = null;
    const tick = () => {
      const diff = WEDDING.getTime() - Date.now();
      if (diff <= 0) {
        $('.countdown', root).hidden = true;
        $('.cd-done', root).hidden = false;
        if (timer) clearInterval(timer);
        return;
      }
      const t = Math.floor(diff / 1000);
      set(el.d, pad(Math.floor(t / 86400)));
      set(el.h, pad(Math.floor((t % 86400) / 3600)));
      set(el.m, pad(Math.floor((t % 3600) / 60)));
      set(el.s, pad(t % 60));
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function createLightbox() {
    const root = $('#lightbox');
    const fotos = (C.galeria && C.galeria.fotos) || [];
    root.innerHTML = `
      <button type="button" class="lb-btn lb-close" aria-label="Cerrar">${icon('cerrar')}</button>
      <figure class="lb-fig media" data-label=""><img alt=""></figure>
      <button type="button" class="lb-btn lb-prev" aria-label="Anterior">${icon('izq')}</button>
      <button type="button" class="lb-btn lb-next" aria-label="Siguiente">${icon('der')}</button>
      <p class="lb-count"></p>`;
    const img = $('img', root), fig = $('.lb-fig', root), count = $('.lb-count', root);
    let i = 0, last = null, x0 = null;
    img.addEventListener('load', () => { img.classList.remove('is-missing'); img.classList.add('is-loaded'); });
    img.addEventListener('error', () => img.classList.add('is-missing'));
    const show = (n) => {
      i = (n + fotos.length) % fotos.length;
      const f = fotos[i];
      img.classList.remove('is-loaded', 'is-missing');
      fig.dataset.label = fileLabel(f.src, f.alt);
      img.alt = f.alt || '';
      img.src = f.src;
      if (img.complete) img.classList.add(img.naturalWidth ? 'is-loaded' : 'is-missing');
      count.textContent = `${i + 1} / ${fotos.length}`;
    };
    const isOpen = () => root.classList.contains('is-open');
    const open = (n) => {
      last = document.activeElement;
      show(n);
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-locked');
      $('.lb-close', root).focus();
    };
    const close = () => {
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-locked');
      if (last) last.focus();
    };
    $('.lb-close', root).addEventListener('click', close);
    $('.lb-prev', root).addEventListener('click', () => show(i - 1));
    $('.lb-next', root).addEventListener('click', () => show(i + 1));
    root.addEventListener('click', (e) => { if (e.target === root || e.target === fig) close(); });
    document.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(i - 1);
      if (e.key === 'ArrowRight') show(i + 1);
    });
    root.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    return { open };
  }

  function initGallery() {
    const sec = $('#galeria');
    if (!sec) return;
    const lb = createLightbox();
    const track = $('.gallery__track', sec), bar = $('.gallery__bar', sec);
    const step = (dir) => {
      const item = $('.gal-item', track);
      const w = item ? item.getBoundingClientRect().width + 14 : track.clientWidth * 0.8;
      track.scrollBy({ left: dir * w, behavior: REDUCED ? 'auto' : 'smooth' });
    };
    $('.gal-nav--prev', sec).addEventListener('click', () => step(-1));
    $('.gal-nav--next', sec).addEventListener('click', () => step(1));
    const progress = () => {
      const max = track.scrollWidth - track.clientWidth;
      bar.style.transform = `scaleX(${(0.15 + (max > 0 ? track.scrollLeft / max : 1) * 0.85).toFixed(3)})`;
    };
    track.addEventListener('scroll', () => requestAnimationFrame(progress), { passive: true });
    window.addEventListener('resize', progress);
    progress();
    track.addEventListener('click', (e) => {
      const b = e.target.closest('.gal-btn');
      if (b) lb.open(parseInt(b.dataset.index, 10));
    });
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function initCopy() {
    document.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const ok = await copyText(b.dataset.copy);
      toast(ok ? 'Datos copiados' : 'No se pudo copiar. Mantén presionado el texto para copiarlo.');
    });
  }

  function initRsvp() {
    const form = $('#rsvp-form');
    if (!form) return;
    const r = C.confirmacion;
    if (Date.now() > new Date(r.fechaLimite).getTime()) {
      form.hidden = true;
      $('#rsvp-closed').hidden = false;
      return;
    }
    const P = G ? G.pases : 0;
    const many = P > 1;
    const max = Math.max(0, parseInt(r.maxAcompanantes, 10) || 0);
    const guests = $('#rsvp-guests'), namesField = $('#rsvp-names');
    const note = $('#rsvp-note'), submitBtn = $('button[type="submit"]', form);
    const fieldOf = (name) => $(`[data-field="${name}"]`, form);
    const setErr = (name, msg) => {
      const f = fieldOf(name);
      if (!f) return;
      f.classList.toggle('has-error', !!msg);
      const p = $('.field__err', f);
      if (p) p.textContent = msg || '';
      const input = $('.input', f);
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    };

    // Selector de personas (1 … pases asignados)
    const hidden = $('#rsvp-personas'), out = $('#rsvp-personas-out'), hint = $('#rsvp-personas-hint');
    const setCount = (n) => {
      n = Math.min(P, Math.max(1, n || 1));
      hidden.value = n;
      out.textContent = n;
      const left = P - n;
      hint.textContent = left ? `${left} ${left === 1 ? 'pase quedará' : 'pases quedarán'} sin usar` : 'Todos los pases confirmados';
      $('[data-step="-1"]', form).disabled = n <= 1;
      $('[data-step="1"]', form).disabled = n >= P;
      // «Confirmar los N pases» solo aparece cuando se bajó el número, para regresar a todos de un toque.
      const all = $('[data-all]', form);
      if (all) all.hidden = !left;
      setErr('personas', '');
    };
    if (hidden) {
      setCount(P);
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-step]');
        if (b) setCount(parseInt(hidden.value, 10) + parseInt(b.dataset.step, 10));
        if (e.target.closest('[data-all]')) setCount(P);
      });
    }

    form.addEventListener('input', (e) => { if (e.target.name) setErr(e.target.name, ''); });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'asistencia') {
        setErr('asistencia', '');
        const si = e.target.value === 'si';
        if (guests) guests.hidden = !si;
        if (namesField) namesField.hidden = !si;
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const nombre = String(data.get('nombre') || '').trim().replace(/\s+/g, ' ');
      const asistencia = data.get('asistencia');
      const si = asistencia === 'si';
      const acomp = parseInt(data.get('acompanantes') || '0', 10);
      const personas = parseInt(data.get('personas') || '0', 10);
      const asistentes = String(data.get('asistentes') || '').trim().replace(/\s+/g, ' ');
      const mensaje = String(data.get('mensaje') || '').trim();
      let first = null;
      const fail = (name, msg) => { setErr(name, msg); if (!first) first = name; };

      if (!nombre) fail('nombre', 'Escribe tu nombre completo.');
      else if (!/^[A-Za-zÀ-ÖØ-öø-ÿÑñ.,'\- ]+$/.test(nombre)) fail('nombre', 'El nombre solo puede contener letras.');
      else if (nombre.split(' ').length < 2) fail('nombre', 'Incluye al menos un nombre y un apellido.');
      if (asistencia !== 'si' && asistencia !== 'no') fail('asistencia', 'Selecciona una opción.');
      if (si && many && (isNaN(personas) || personas < 1 || personas > P)) fail('personas', `Elige entre 1 y ${P} personas.`);
      if (si && !P && max > 0 && (isNaN(acomp) || acomp < 0 || acomp > max)) fail('acompanantes', `Elige entre 0 y ${max} acompañantes.`);

      if (first) {
        const f = fieldOf(first);
        const target = f && $('input:not([type="hidden"]), select, textarea, button', f);
        if (target) target.focus();
        return;
      }

      // Pases confirmados: 0 si no asiste; nunca más que los asignados
      const conf = !P ? 0 : (si ? (many ? personas : 1) : 0);

      const lines = [
        `*${r.tituloMensaje}*`,
        `Boda de ${C.novios.novia} & ${C.novios.novio} · ${fmtDay(WEDDING)}`,
        '',
        `*Nombre:* ${nombre}`
      ];
      if (G) lines.push(`*Tipo de invitado:* ${G.participacion}`, `*Código de invitación:* ${G.id}`);
      lines.push(`*Asistencia:* ${si ? (many ? 'Sí asistiremos' : 'Sí asistiré') : (many ? 'No podremos asistir' : 'No podré asistir')}`);
      if (P) lines.push(`*Pases asignados:* ${P}`, `*Pases confirmados:* ${conf}`, `*Pases no utilizados:* ${P - conf}`);
      else if (si && max > 0) lines.push(`*Acompañantes:* ${acomp}`, `*Total de personas:* ${acomp + 1}`);
      if (si && asistentes) lines.push(`*Asistentes:* ${asistentes}`);
      if (mensaje) lines.push('', '*Mensaje para los novios:*', mensaje);

      const url = `https://wa.me/${String(r.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(lines.join('\n'))}`;

      // Modalidad en línea: el servidor valida y guarda antes de abrir WhatsApp
      if (G && window.DATOS && window.DATOS.remoto) {
        submitBtn.disabled = true;
        note.classList.remove('is-error');
        note.textContent = 'Guardando tu confirmación…';
        try {
          await window.DATOS.confirmar({ codigo: G.id, asiste: si, confirmados: conf, asistentes, mensaje });
        } catch (err) {
          submitBtn.disabled = false;
          note.classList.add('is-error');
          note.textContent = `No se pudo registrar tu confirmación: ${err.message}. Intenta de nuevo.`;
          return;
        }
        submitBtn.disabled = false;
        note.textContent = '¡Gracias! Tu confirmación quedó registrada. Abriendo WhatsApp…';
        window.location.href = url;
        return;
      }

      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      else window.location.href = url;
    });
  }

  /* Cuenta animada del número de pases al aparecer en pantalla */
  function initPass() {
    const num = $('.pass__num');
    if (!num) return;
    const target = parseInt(num.dataset.count, 10) || 0;
    const pass = num.closest('.pass');
    const run = () => {
      if (REDUCED) { num.textContent = target; pass.classList.add('is-counted'); return; }
      const t0 = performance.now(), dur = 1400;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        num.textContent = Math.round((1 - Math.pow(1 - k, 3)) * target);
        if (k < 1) requestAnimationFrame(step);
        else pass.classList.add('is-counted');
      };
      requestAnimationFrame(step);
    };
    if (REDUCED || !('IntersectionObserver' in window)) { run(); return; }
    num.textContent = '0';
    const io = new IntersectionObserver((entries) => {
      if (entries.some((x) => x.isIntersecting)) { io.disconnect(); setTimeout(run, 450); }
    }, { threshold: 0.6 });
    io.observe(num);
  }

  function createPlayer() {
    const root = $('#player'), audio = $('#bg-audio');
    if (!on('musica') || !C.musica || !C.musica.archivo) { root.remove(); return { play() {} }; }
    const m = C.musica;
    audio.src = m.archivo;
    audio.loop = m.repetir !== false;
    audio.volume = typeof m.volumen === 'number' ? m.volumen : 0.6;
    root.innerHTML = `<button type="button" class="player__btn" aria-pressed="false" aria-label="Reproducir música" title="${esc(m.titulo)}"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${icon('play', 'ico-play')}</button>`;
    const btn = $('button', root);
    let wasPlaying = false;
    const sync = () => {
      const playing = !audio.paused && !audio.ended;
      root.classList.toggle('is-playing', playing);
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', playing ? 'Pausar música' : 'Reproducir música');
    };
    ['play', 'playing', 'pause', 'ended'].forEach((ev) => audio.addEventListener(ev, sync));
    audio.addEventListener('error', () => {
      root.classList.add('is-error');
      btn.title = 'No se encontró el archivo de música';
      sync();
    });
    const play = () => {
      const p = audio.play();
      if (p && p.catch) p.catch(sync);
    };
    btn.addEventListener('click', () => (audio.paused ? play() : audio.pause()));
    // Pausa al cambiar de aplicación o pestaña, bloquear el teléfono o cerrar la invitación.
    // Al regresar continúa solo si estaba sonando.
    const pauseAway = () => { if (!audio.paused) { wasPlaying = true; audio.pause(); } };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseAway();
      else if (wasPlaying) { wasPlaying = false; play(); }
    });
    window.addEventListener('pagehide', pauseAway);
    window.addEventListener('blur', () => { if (document.hidden) pauseAway(); });
    return { play };
  }

  /* =====================================================================
     INICIO
     ===================================================================== */
  async function start() {
    applyTheme();
    if (CODE && window.DATOS) {
      try { G = normalizeGuest(await window.DATOS.obtenerInvitado(CODE)); }
      catch (e) { console.warn('No se pudo cargar la invitación personalizada:', e); G = null; }
    }
    // Pase digital con QR: en línea viene del servidor; en modo local se muestra una muestra
    let PASE = null, conPase = false;
    if (G && window.PaseQR && on('paseDigital')) {
      if (window.DATOS && window.DATOS.remoto) {
        try { PASE = await window.DATOS.obtenerPase(CODE); conPase = !!PASE; }
        catch (e) { console.warn('No se pudo cargar el pase digital:', e); }
      } else {
        conPase = !!(C.paseDigital && C.paseDigital.muestraEnModoLocal);
      }
    }
    renderWelcome();

    const parts = [renderHero()];
    if (G) parts.push(renderHonor());
    if (on('invitacion')) parts.push(renderInvite());
    if (on('cuentaRegresiva')) parts.push(renderCountdown());
    if (on('ceremonia')) parts.push(renderVenue(C.ceremonia, 'ceremonia', 'cruz', { fecha: true, desc: 'fotografía de la iglesia' }));
    if (on('recepcion')) parts.push(renderVenue(C.recepcion, 'recepcion', 'copa', { reverse: true, tinted: true, desc: 'fotografía del lugar' }));
    if (on('itinerario')) parts.push(renderItinerary());
    if (on('galeria') && C.galeria && C.galeria.fotos.length) parts.push(renderGallery());
    if (on('vestimenta')) parts.push(renderDress());
    if (on('regalos')) parts.push(renderGifts());
    if (on('confirmacion')) parts.push(renderRsvp());
    if (conPase) parts.push(window.PaseQR.seccion(G, PASE));
    parts.push(renderFooter());
    $('#app').innerHTML = parts.join('');

    bindImages(document);
    const player = createPlayer();
    initReveal();
    initParallax();
    initCountdown();
    initGallery();
    initCopy();
    initRsvp();
    initPass();
    if (conPase) window.PaseQR.iniciar();

    const welcome = $('#welcome');
    const openInvitation = () => {
      if (welcome.classList.contains('is-opening')) return;
      welcome.classList.add('is-opening');
      if (on('musica') && C.musica && C.musica.iniciarAlAbrir) player.play();
      setTimeout(() => {
        window.scrollTo(0, 0);
        document.body.classList.remove('is-locked');
        document.body.classList.add('is-open');
        welcome.classList.add('is-gone');
        welcome.setAttribute('aria-hidden', 'true');
        const p = $('#player');
        if (p) p.classList.add('is-on');
        setTimeout(() => { welcome.style.display = 'none'; }, 1200);
      }, REDUCED ? 50 : 3700);
    };
    $('#open-btn').addEventListener('click', openInvitation);
    welcome.addEventListener('click', openInvitation);
    welcome.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openInvitation(); } });
    $('#open-btn').focus({ preventScroll: true });
  }

  start();
})();
