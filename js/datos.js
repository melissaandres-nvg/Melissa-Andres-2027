/* =====================================================================
   CAPA DE DATOS DE LA INVITACIÓN PÚBLICA
   ---------------------------------------------------------------------
   Obtiene UN invitado por su código y registra su confirmación.
   La modalidad se elige en config.js → datos.modo:

   - 'local':    lee js/invitados.js. La confirmación solo se envía por
                 WhatsApp (no se guarda en ningún servidor).
   - 'supabase': consulta el servidor mediante funciones seguras.
                 Nunca descarga la lista completa de invitados y el
                 servidor valida que no se excedan los pases.

   No necesitas editar este archivo.
   ===================================================================== */
(function () {
  'use strict';

  const C = window.CONFIG || {};
  const CFG = C.datos || {};
  const SB = CFG.supabase || {};
  const REMOTO = CFG.modo === 'supabase' && !!SB.url && !!SB.anonKey;
  const PANEL_KEY = 'boda-panel-invitados';   // misma clave que usa el panel
  const CODIGO_VALIDO = /^[A-Za-z0-9_-]{3,40}$/;

  const conTiempo = (promesa, ms) => Promise.race([
    promesa,
    new Promise((_, rej) => setTimeout(() => rej(new Error('El servidor tardó demasiado en responder')), ms))
  ]);

  async function rpc(funcion, cuerpo) {
    const url = `${String(SB.url).replace(/\/$/, '')}/rest/v1/rpc/${funcion}`;
    const res = await conTiempo(fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB.anonKey, Authorization: `Bearer ${SB.anonKey}` },
      body: JSON.stringify(cuerpo)
    }), 8000);
    const datos = await res.json().catch(() => null);
    if (!res.ok) throw new Error((datos && (datos.message || datos.hint)) || 'Error del servidor');
    return datos;
  }

  function buscarLocal(codigo) {
    // Vista previa desde el panel: usa los datos guardados en este navegador
    // (permite ver invitados recién creados antes de exportar invitados.js).
    try {
      if (new URLSearchParams(window.location.search).get('vista') === 'panel') {
        const guardados = JSON.parse(window.localStorage.getItem(PANEL_KEY) || 'null');
        if (Array.isArray(guardados)) {
          const g = guardados.find((x) => String(x.id) === codigo);
          if (g) return g;
        }
      }
    } catch (e) { /* sin acceso a localStorage */ }
    const lista = (window.INVITADOS && window.INVITADOS.lista) || [];
    return lista.find((x) => String(x.id) === codigo) || null;
  }

  window.DATOS = {
    remoto: REMOTO,

    /** Devuelve los datos públicos de un invitado o null. */
    async obtenerInvitado(codigo) {
      codigo = String(codigo || '').trim();
      if (!CODIGO_VALIDO.test(codigo)) return null;
      if (REMOTO) return await rpc('obtener_invitacion', { p_codigo: codigo });
      return buscarLocal(codigo);
    },

    /** Pase digital con QR (folio, token y pases). Solo en modalidad en línea. */
    async obtenerPase(codigo) {
      codigo = String(codigo || '').trim();
      if (!REMOTO || !CODIGO_VALIDO.test(codigo)) return null;
      return await rpc('obtener_pase', { p_codigo: codigo });
    },

    /** Registra la confirmación. En modalidad local no hace nada. */
    async confirmar(d) {
      if (!REMOTO) return { ok: true, remoto: false };
      return await rpc('confirmar_asistencia', {
        p_codigo: d.codigo,
        p_asiste: !!d.asiste,
        p_confirmados: d.confirmados,
        p_asistentes: d.asistentes || null,
        p_mensaje: d.mensaje || null
      });
    }
  };
})();
