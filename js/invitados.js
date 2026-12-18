/* =====================================================================
   INVITADOS Y PADRINOS · Enlaces personalizados
   ---------------------------------------------------------------------
   RECOMENDADO: administra la lista desde el panel (admin/index.html) y
   usa su botón «Exportar invitados.js» para reemplazar este archivo.
   También puedes editarlo a mano.

   Cada invitado tiene un código aleatorio (id). Su enlace es:

       https://TU-SITIO/index.html?invitado=k7Qm2xPa

   Si el enlace no trae ?invitado= o el código no existe / está inactivo,
   se muestra la invitación general sin cambios.

   AVISO (modalidad local): este archivo es PÚBLICO. Cualquiera puede
   leerlo desde el navegador. Por eso NO incluye teléfonos ni estados de
   confirmación. El código no es una contraseña: solo personaliza.
   En modalidad en línea (Supabase) deja "lista: []" y los invitados se
   consultan uno por uno desde el servidor.

   Los nombres incluidos son DATOS FICTICIOS DE EJEMPLO.
   ===================================================================== */

window.INVITADOS = {

  /* ------------------------------------------------------------------
     TEXTOS GENERALES
     {pases} se reemplaza por la cantidad de pases del invitado.
     ------------------------------------------------------------------ */
  seccion: {
    etiqueta: 'Con especial cariño',
    despedida: 'Con cariño,',
    textoPases: 'Hemos reservado especialmente para ustedes {pases} pases de acceso',
    textoPase: 'Hemos reservado especialmente para ti {pases} pase de acceso'
  },

  /* ------------------------------------------------------------------
     TIPOS DE INVITADO
     Para crear un tipo nuevo copia un bloque y cambia su clave.
     titulo:        encabezado de la tarjeta personalizada.
     participacion: nombre del tipo (panel, pase y WhatsApp).
     mensaje:       agradecimiento. Admite {nombres}, {novia}, {novio}.
     icono:         lazo, anillos, arras, velacion, biblia, rosario, ramo,
                    banda, musica, pastel, madrina, familia, sobre,
                    corazon, cruz, copa, estrella, iglesia
     padrino:       true si cuenta como padrino/madrina en el panel.
     saludo:        (opcional) 'Queridos', 'Querida', 'Querido'…
     ------------------------------------------------------------------ */
  tipos: {
    general: {
      titulo: 'Una invitación para ti',
      participacion: 'Invitado',
      icono: 'sobre',
      mensaje: 'Nos llena de alegría compartir contigo el día en que uniremos nuestras vidas ante Dios. Gracias por ser parte de nuestra historia.'
    },
    familias: {
      titulo: 'Una invitación para su familia',
      participacion: 'Familia invitada',
      icono: 'familia',
      saludo: 'Querida',
      mensaje: 'Será una alegría enorme compartir con toda su familia el día en que uniremos nuestras vidas ante Dios.'
    },
    familia: {
      titulo: 'Nuestra familia',
      participacion: 'Familiar especial',
      icono: 'familia',
      mensaje: 'Gracias por su amor de siempre. Este día no estaría completo sin ustedes a nuestro lado.'
    },
    lazo: {
      titulo: 'Nuestros padrinos de lazo',
      participacion: 'Padrinos de lazo',
      icono: 'lazo',
      padrino: true,
      mensaje: 'Gracias por aceptar ser parte de nuestra unión y representar el lazo de amor que nos acompañará durante toda nuestra vida.'
    },
    anillos: {
      titulo: 'Nuestros padrinos de anillos',
      participacion: 'Padrinos de anillos',
      icono: 'anillos',
      padrino: true,
      mensaje: 'Gracias por entregarnos los anillos que simbolizan nuestra fidelidad y el amor sin fin que hoy nos prometemos ante Dios.'
    },
    arras: {
      titulo: 'Nuestros padrinos de arras',
      participacion: 'Padrinos de arras',
      icono: 'arras',
      padrino: true,
      mensaje: 'Gracias por bendecirnos con las arras, símbolo de los bienes que compartiremos y del cuidado que nos daremos el uno al otro.'
    },
    velacion: {
      titulo: 'Nuestros padrinos de velación',
      participacion: 'Padrinos de velación',
      icono: 'velacion',
      padrino: true,
      mensaje: 'Gracias por acompañarnos como guía y ejemplo en este nuevo camino. Su fe y su cariño serán luz en nuestro matrimonio.'
    },
    biblia: {
      titulo: 'Nuestros padrinos de Biblia y rosario',
      participacion: 'Padrinos de Biblia y rosario',
      icono: 'biblia',
      padrino: true,
      mensaje: 'Gracias por regalarnos la Palabra de Dios y el rosario que guiarán nuestra oración como familia.'
    },
    ramo: {
      titulo: 'Nuestras madrinas de ramo',
      participacion: 'Madrinas de ramo',
      icono: 'ramo',
      padrino: true,
      saludo: 'Queridas',
      mensaje: 'Gracias por el ramo que acompañará a la novia hasta el altar y que será ofrecido a la Virgen como signo de gratitud.'
    },
    banda: {
      titulo: 'Nuestro padrino de banda',
      participacion: 'Padrino de banda',
      icono: 'banda',
      padrino: true,
      saludo: 'Querido',
      mensaje: 'Gracias por llenar de música y alegría nuestra celebración. Tu cariño se escuchará en cada canción.'
    },
    musica: {
      titulo: 'Nuestro padrino de música',
      participacion: 'Padrino de música',
      icono: 'musica',
      padrino: true,
      saludo: 'Querido',
      mensaje: 'Gracias por poner música a uno de los días más felices de nuestra vida.'
    },
    pastel: {
      titulo: 'Nuestros padrinos de pastel',
      participacion: 'Padrinos de pastel',
      icono: 'pastel',
      padrino: true,
      mensaje: 'Gracias por endulzar nuestra celebración y compartir con nosotros este momento tan especial.'
    },
    cojines: {
      titulo: 'Nuestra madrina de cojines',
      participacion: 'Madrina de cojines',
      icono: 'corazon',
      padrino: true,
      saludo: 'Querida',
      mensaje: 'Gracias por los cojines sobre los que nos arrodillaremos para recibir la bendición de Dios. Tu cariño nos acompañará en ese momento tan sagrado.'
    },
    copas: {
      titulo: 'Nuestra madrina de copas',
      participacion: 'Madrina de copas',
      icono: 'copa',
      padrino: true,
      saludo: 'Querida',
      mensaje: 'Gracias por las copas con las que brindaremos por nuestra unión. Cada brindis llevará tu cariño.'
    },
    madrinas: {
      titulo: 'Nuestras madrinas',
      participacion: 'Madrinas',
      icono: 'madrina',
      padrino: true,
      saludo: 'Queridas',
      mensaje: 'Gracias por su cariño incondicional y por acompañarnos tan de cerca en la preparación de este día.'
    },
    damas: {
      titulo: 'Nuestras damas de honor',
      participacion: 'Damas de honor',
      icono: 'ramo',
      saludo: 'Queridas',
      mensaje: 'Gracias por estar a nuestro lado en este día tan especial. Será un honor tenerlas junto a la novia en cada momento de nuestra boda.'
    }
  },

  /* ------------------------------------------------------------------
     LISTA DE INVITADOS (solo datos públicos)
     id:      código aleatorio único (lo genera el panel).
     activo:  false desactiva el enlace.
     tipo:    una clave de "tipos".
     nombres: uno o varios; se muestran como "Ana y Luis".
     pases:   lugares asignados (1 o más).
     Opcionales: saludo, titulo, mensaje, imagen.
     ------------------------------------------------------------------ */
  /* Modalidad en línea (Supabase): la lista vive en la base de datos y se
     administra desde el panel. Se deja vacía para no publicar nombres. */
  lista: []
};
