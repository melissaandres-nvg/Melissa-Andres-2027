/* =====================================================================
   CONFIGURACIÓN DE LA INVITACIÓN
   ---------------------------------------------------------------------
   Este es el ÚNICO archivo que necesitas editar para personalizar la
   invitación. El HTML no contiene textos: todo se genera desde aquí.

   IMPORTANTE: todos los nombres, direcciones, teléfonos y cuentas que
   aparecen a continuación son DATOS FICTICIOS DE EJEMPLO. Sustitúyelos
   por la información real antes de publicar.

   Consejos:
   - Respeta las comillas '...' y las comas al final de cada línea.
   - Para ocultar una sección, cambia su valor a false en "secciones".
   - Las rutas de imágenes son relativas a index.html.
   ===================================================================== */

window.CONFIG = {

  /* ------------------------------------------------------------------
     METADATOS
     Título de la pestaña del navegador. (Los metadatos para compartir
     en WhatsApp se editan en index.html, ver README.)
     ------------------------------------------------------------------ */
  meta: {
    titulo: 'Melissa & Andrés · Nuestra boda',
    colorNavegador: '#F8F5EF'
  },

  /* ------------------------------------------------------------------
     ACTIVAR / DESACTIVAR SECCIONES  (true = visible, false = oculta)
     ------------------------------------------------------------------ */
  secciones: {
    invitacion: true,
    cuentaRegresiva: true,
    ceremonia: true,
    recepcion: true,
    itinerario: true,
    galeria: true,
    vestimenta: true,
    regalos: false,
    confirmacion: true,
    paseDigital: true,      // Pase con código QR (invitaciones personalizadas)
    musica: true
  },

  /* ------------------------------------------------------------------
     NOVIOS  (EJEMPLO)
     ------------------------------------------------------------------ */
  novios: {
    novia: 'Melissa',
    novio: 'Andrés',
    iniciales: 'M & A',        // Se muestran en la carta del sobre
    inicialesSello: 'MA',      // Se muestran en el sello de lacre (2 letras)
    hashtag: '#MelissaYAndres'
  },

  /* ------------------------------------------------------------------
     FECHA Y HORA DE LA CEREMONIA
     Formato: AAAA-MM-DDTHH:MM:SS-06:00
     "-06:00" corresponde a la hora del centro de México (Taxco) (desde 2022 ya
     no hay horario de verano, por lo que el desfase es fijo todo el año).
     La cuenta regresiva y todas las fechas se calculan a partir de aquí.
     ------------------------------------------------------------------ */
  fechaHora: '2027-01-09T15:00:00-06:00',
  zonaHoraria: 'America/Mexico_City',

  /* ------------------------------------------------------------------
     PANTALLA DE BIENVENIDA (sobre con sello de lacre)
     ------------------------------------------------------------------ */
  bienvenida: {
    // Imagen cuadrada de la invitación cerrada (PNG con fondo transparente).
    // La animación la divide en dos puertas y separa el medallón central.
    imagenSobre: 'assets/images/sobre.webp',
    // Listones recortados del sobre (se animan al desamarrarse)
    imagenListones: 'assets/images/listones.webp',
    // Medallión central con el extremo de los listones (se eleva al abrir)
    imagenSello: 'assets/images/sello.webp',
    // Marco floral que aparece detrás de las puertas al abrir
    marcoInterior: 'assets/images/marco-floral.webp',
    // Iniciales con fecha que aparecen dentro del marco al abrir ('' = texto)
    imagenIniciales: 'assets/images/iniciales.webp',
    texto: 'Tenemos el honor de invitarte a nuestra boda',
    indicacion: 'Toca el sello para abrir'
  },

  /* ------------------------------------------------------------------
     PORTADA PRINCIPAL
     Para cambiar la fotografía, reemplaza el archivo o cambia la ruta.
     "enfoque" indica qué parte de la foto se prioriza al recortar en
     celulares (ej. 'center 30%' = centrado, un poco hacia arriba).
     ------------------------------------------------------------------ */
  portada: {
    etiqueta: 'Nuestra boda',
    // Imagen con los nombres (PNG/WebP transparente). Deja '' para usar texto.
    imagenNombres: 'assets/images/nombres.webp',
    foto: 'assets/images/portada-fiesta.webp',
    textoAlternativo: 'Melissa y Andrés juntos, ella con vestido de novia de encaje y él con guayabera blanca',
    enfoque: '50% 22%',
    ciudad: 'Taxco de Alarcón, Gro.',
    indicador: 'Desliza'
  },

  /* ------------------------------------------------------------------
     INVITACIÓN RELIGIOSA
     ------------------------------------------------------------------ */
  invitacion: {
    etiqueta: 'Con la bendición de Dios',
    titulo: 'Te invitamos a nuestra boda',
    // Imagen destacada (escultura de mármol). Deja src: '' para ocultarla.
    imagen: { src: 'assets/images/escultura.webp', alt: 'Escultura de mármol de Melissa y Andrés' },
    mensaje: 'Con la bendición de Dios y de nuestros padres, tenemos el honor de invitarte a ser testigo de nuestra unión en el sacramento del matrimonio.',
    cita: {
      texto: 'Lo que Dios ha unido, que no lo separe el hombre.',
      referencia: 'Marcos 10:9'
    },
    // Mensaje personal de los novios (déjalo vacío '' para ocultarlo)
    mensajePersonal: 'Tu presencia hará de este día un recuerdo aún más hermoso. Gracias por acompañarnos en el comienzo de nuestra vida juntos.'
  },

  /* ------------------------------------------------------------------
     PADRES Y PADRINOS  (EJEMPLO)
     Puedes agregar o quitar padrinos libremente.
     ------------------------------------------------------------------ */
  familia: {
    padresNovia: ['Victor Miguel Nava Martínez', 'Martina Calderón Avilez'],
    padresNovio: ['Catalina Gutierrez Hernandez', 'Andres Vega Gomez'],
    padrinos: [
      { rol: 'Padrinos de velación', nombres: ['Jorge Enrique Cervantes Rogel', 'Leonor Delgado Bahena'] },
      { rol: 'Padrinos de anillos', nombres: ['Victor Miguel Nava Martínez', 'Martina Calderón Avilez'] },
      { rol: 'Padrinos de lazo', nombres: ['Martín Aurelio Viveros Ayala', 'Claudia Hernández Martinez'] },
      { rol: 'Padrinos de arras', nombres: ['Saúl Enrique Roque Jiménez', 'Diana Laura Maldonado Martínez'] },
      { rol: 'Padrinos de Biblia y rosario', nombres: ['Víctor Miguel Nava Romaniz', 'Julia Martínez Ayala'] },
      { rol: 'Madrina de cojines', nombres: ['Diana Velasco Lara'] },
      { rol: 'Madrinas de ramo', nombres: ['Amy Paola Nava Calderón', 'Jacqueline González Juárez', 'Karen Michelle Nava Calderón'] },
      { rol: 'Madrina de copas', nombres: ['Ma. Guadalupe Labra Barrera'] }
    ]
  },

  /* ------------------------------------------------------------------
     CUENTA REGRESIVA
     ------------------------------------------------------------------ */
  cuentaRegresiva: {
    etiqueta: 'Cuenta regresiva',
    titulo: 'Faltan',
    mensajeFinal: '¡Llegó el gran día! Gracias por acompañarnos.'
  },

  /* ------------------------------------------------------------------
     CEREMONIA RELIGIOSA  (EJEMPLO)
     "mapa": pega aquí el enlace de Google Maps (Compartir > Copiar enlace).
     ------------------------------------------------------------------ */
  ceremonia: {
    etiqueta: 'Ceremonia religiosa',
    lugar: 'Parroquia de Santa Prisca y San Sebastián',
    hora: '15:00',
    direccion: 'Plaza Borda s/n, Centro, Taxco de Alarcón, Gro.',
    mapa: 'https://maps.google.com/maps?client=safari&fvr=1&pvq=OhYweDA6MHg2MWZmYTk0Y2Q4NmJhMzU4&vet=10CAAQoqAOahcKEwiYj4ru4MKYAxUAAAAAHQAAAAAQDQ..i&cs=1&um=1&ie=UTF-8&fb=1&gl=mx&sa=X&ftid=0x85cc4b33e3be8aeb:0x61ffa94cd86ba358',
    foto: 'assets/images/iglesia.webp',
    textoAlternativo: 'Fachada de la parroquia',
    enfoque: '48% center',   // Encuadre de la foto dentro del arco
    boton: 'Cómo llegar'
  },

  /* ------------------------------------------------------------------
     RECEPCIÓN  (EJEMPLO)  — se oculta con secciones.recepcion = false
     ------------------------------------------------------------------ */
  recepcion: {
    etiqueta: 'Recepción',
    lugar: 'Quinta Florida',
    hora: '17:30',
    direccion: 'Taxco de Alarcón, Gro.',   // PENDIENTE: dirección exacta de la recepción
    mapa: 'https://maps.app.goo.gl/mypaEJwz7WvY8uhd9',
    foto: 'assets/images/recepcion.webp',
    textoAlternativo: 'Entrada del lugar de la recepción',
    boton: 'Ver ubicación'
  },

  /* ------------------------------------------------------------------
     ITINERARIO
     Agrega, elimina o reordena elementos. Se muestran en este orden.
     Iconos disponibles: iglesia, cruz, anillos, copa, corazon, cena,
     musica, estrella, regalo, camara, pastel, reloj
     ------------------------------------------------------------------ */
  itinerario: {
    etiqueta: 'Itinerario',
    titulo: 'El gran día',
    actividades: [
      { hora: '15:00', titulo: 'Misa', descripcion: 'Celebración del sacramento del matrimonio.', icono: 'iglesia' },
      { hora: '17:30', titulo: 'Recepción', descripcion: 'Bienvenida en Quinta Florida.', icono: 'estrella' },
      { hora: '17:30', titulo: 'Cóctel de bienvenida', descripcion: 'Bebidas y bocadillos al atardecer.', icono: 'copa' },
      { hora: '18:30', titulo: 'Entrada de los novios', descripcion: 'Recibimos juntos a los recién casados.', icono: 'anillos' },
      { hora: '19:00', titulo: 'Primer baile', descripcion: 'El primer baile como esposos.', icono: 'corazon' },
      { hora: '20:30', titulo: 'Cena', descripcion: 'Menú de dos tiempos.', icono: 'cena' },
      { hora: '21:00', titulo: 'Celebración', descripcion: 'Música y baile hasta que el cuerpo aguante.', icono: 'musica' }
    ]
  },

  /* ------------------------------------------------------------------
     GALERÍA
     orientacion: 'vertical' u 'horizontal' (define la proporción).
     ------------------------------------------------------------------ */
  galeria: {
    etiqueta: 'Galería',
    titulo: 'Nuestra historia',
    indicacion: 'Toca una fotografía para verla en pantalla completa',
    fotos: [
      { src: 'assets/images/novios-01.webp', alt: 'Los novios frente al mar al anochecer', orientacion: 'vertical' },
      { src: 'assets/images/novios-02.webp', alt: 'Los novios en el malecón con la bahía al fondo', orientacion: 'vertical' },
      { src: 'assets/images/novios-03.webp', alt: 'Abrazo de los novios junto al mar', orientacion: 'vertical' },
      { src: 'assets/images/novios-04.webp', alt: 'Los novios mirándose en el mirador', orientacion: 'vertical' },
      { src: 'assets/images/novios-05.webp', alt: 'Beso de los novios bajo los árboles', orientacion: 'vertical' },
      { src: 'assets/images/novios-06.webp', alt: 'Los novios en el mirador frente a los acantilados', orientacion: 'horizontal' },
      { src: 'assets/images/novios-07.webp', alt: 'Los novios frente a la escultura de manos rojas', orientacion: 'vertical' },
      { src: 'assets/images/novios-08.webp', alt: 'Los novios celebrando con bengalas en alto', orientacion: 'vertical' },
      { src: 'assets/images/novios-09.webp', alt: 'Beso de los novios en sus sillones blancos', orientacion: 'horizontal' },
      { src: 'assets/images/novios-10.webp', alt: 'Los novios abrazados entre luces doradas', orientacion: 'vertical' },
      { src: 'assets/images/novios-11.webp', alt: 'Los novios en su mesa con letras LOVE', orientacion: 'horizontal' },
      { src: 'assets/images/novios-12.webp', alt: 'Beso de los novios frente al letrero iluminado', orientacion: 'vertical' },
      { src: 'assets/images/novios-13.webp', alt: 'Los novios caminando entre bengalas', orientacion: 'horizontal' }
    ]
  },

  /* ------------------------------------------------------------------
     CÓDIGO DE VESTIMENTA
     ilustraciones: activa:true para mostrar dos imágenes de referencia.
     ------------------------------------------------------------------ */
  vestimenta: {
    etiqueta: 'Código de vestimenta',
    tipo: 'Colores reservados',
    // Deja descripcion y coloresSugeridos vacíos ('' y []) para mostrar
    // únicamente los colores que no deben usarse.
    descripcion: '',
    coloresSugeridos: [],
    coloresSugeridosAnteriores: [
      { nombre: 'Verde olivo', hex: '#6B6B4E' },
      { nombre: 'Azul noche', hex: '#2E3A4F' },
      { nombre: 'Terracota', hex: '#A8644A' },
      { nombre: 'Malva', hex: '#9C7E8A' },
      { nombre: 'Arena', hex: '#C9B79C' }
    ],
    coloresReservados: {
      titulo: '',   // '' oculta la etiqueta pequeña sobre los colores
      nota: 'Con cariño, te pedimos evitar estos tonos: el blanco está reservado para la novia y el rojo para sus damas.',
      colores: [
        { nombre: 'Blanco', hex: '#FFFFFF' },
        { nombre: 'Marfil', hex: '#F3EDE1' },
        { nombre: 'Champagne', hex: '#E6D8C3' },
        { nombre: 'Rojo', hex: '#A3202A' }
      ]
    },
    ilustraciones: {
      activa: false,
      ella: 'assets/images/vestimenta-ella.webp',
      el: 'assets/images/vestimenta-el.webp'
    }
  },

  /* ------------------------------------------------------------------
     MESA DE REGALOS  (EJEMPLO) — se oculta con secciones.regalos = false
     ------------------------------------------------------------------ */
  regalos: {
    etiqueta: 'Mesa de regalos',
    titulo: 'Tu presencia es nuestro mejor regalo',
    mensaje: 'Si deseas tener un detalle con nosotros, te compartimos algunas opciones. Gracias de corazón por tu cariño.',
    mesas: [
      { nombre: 'Liverpool', detalle: 'Evento 51234567', url: 'https://mesaderegalos.liverpool.com.mx/' },
      { nombre: 'Amazon', detalle: 'Lista Melissa & Andrés', url: 'https://www.amazon.com.mx/wedding' }
    ],
    sobres: {
      activa: true,
      titulo: 'Lluvia de sobres',
      texto: 'El día de la boda habrá un buzón en la recepción.'
    },
    banco: {
      activa: true,
      titulo: 'Transferencia bancaria',
      titular: 'Melissa Ruiz López',
      banco: 'Banco Ejemplo',
      clabe: '012 180 00123456789 0',
      cuenta: '0123456789',
      concepto: 'Boda M&A'
    }
  },

  /* ------------------------------------------------------------------
     CONFIRMACIÓN DE ASISTENCIA (RSVP por WhatsApp)
     whatsapp: número con código de país, sin espacios ni signos.
               México: 52 + 10 dígitos  (ej. 525512345678)
     fechaLimite: después de esta fecha el formulario se cierra.
     maxAcompanantes: 0 oculta el campo de acompañantes.
     ------------------------------------------------------------------ */
  confirmacion: {
    etiqueta: 'Confirmación de asistencia',
    titulo: '¿Nos acompañas?',
    mensaje: 'Por favor confirma tu asistencia. Al presionar el botón se abrirá WhatsApp con tu mensaje listo para enviar.',
    whatsapp: '527621244233',
    fechaLimite: '2026-12-25T23:59:59-06:00',
    maxAcompanantes: 3,
    tituloMensaje: 'Confirmación de asistencia',
    mensajeCerrado: 'El periodo de confirmación ha concluido. Si necesitas comunicarte con nosotros, escríbenos directamente.'
  },

  /* ------------------------------------------------------------------
     PASE DIGITAL CON CÓDIGO QR (dentro de la invitación personalizada)
     El QR solo contiene un token aleatorio: ningún nombre ni cantidad.
     Funciona con datos.modo = 'supabase'. En modo local se muestra una
     MUESTRA sin validez para que puedas ver el diseño.
     ------------------------------------------------------------------ */
  paseDigital: {
    activo: true,
    etiqueta: 'Tu pase de acceso',
    titulo: 'Pase digital',
    mensaje: 'Presenta este código en la entrada el día de la boda. Puedes descargarlo o guardarlo en tu teléfono.',
    muestraEnModoLocal: true
  },

  /* ------------------------------------------------------------------
     CONTROL DE ACCESO (acceso.html)
     prefijoQR: identifica los códigos de esta boda. Si lo cambias
                después de enviar los pases, los QR anteriores no se
                reconocerán.
     ------------------------------------------------------------------ */
  acceso: {
    prefijoQR: 'MA27',
    sonido: true,
    vibracion: true,
    historialVisible: 30     // últimos accesos que muestra el celular
  },

  /* ------------------------------------------------------------------
     INVITADOS Y PASES · MODALIDAD DE DATOS
     modo: 'local'    → los invitados se leen de js/invitados.js
                        (se administra con admin/index.html y se exporta).
           'supabase' → los invitados y confirmaciones viven en Supabase
                        (ver supabase/esquema.sql y README).
     capacidadEvento: lugares totales; el panel calcula cuántos quedan.
     supabase.anonKey es una clave PÚBLICA por diseño; la seguridad la
     dan las políticas RLS del esquema. Nunca pongas aquí la service_role.
     ------------------------------------------------------------------ */
  datos: {
    modo: 'supabase',
    capacidadEvento: 250,
    supabase: {
      url: 'https://dpmlflhgjbmxabdanvgb.supabase.co',
      // Clave PÚBLICA (rol anon). La seguridad la dan RLS y las funciones del servidor.
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwbWxmbGhnamJteGFiZGFudmdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMTE4NzAsImV4cCI6MjExMjg4Nzg3MH0.SxWPYj_chLgzkyf7unqjdCGySeEqmfo78-netyZarj8'
    }
  },

  /* ------------------------------------------------------------------
     MÚSICA DE FONDO
     La música solo inicia tras una interacción (requisito de los
     navegadores móviles). iniciarAlAbrir: comienza al abrir el sobre.
     ------------------------------------------------------------------ */
  musica: {
    archivo: 'assets/audio/boda.mp3',
    titulo: 'Música de fondo',
    repetir: true,
    volumen: 0.6,
    iniciarAlAbrir: true
  },

  /* ------------------------------------------------------------------
     MARCO FLORAL DE LAS SECCIONES
     Mitad superior e inferior del marco; se ajustan al ancho de la
     pantalla y se unen con barras doradas laterales.
     activa: false para quitarlo.
     ------------------------------------------------------------------ */
  decoracion: {
    activa: true,
    superior: 'assets/images/marco-superior.webp',
    inferior: 'assets/images/marco-inferior.webp'
  },

  /* ------------------------------------------------------------------
     CIERRE
     ------------------------------------------------------------------ */
  cierre: {
    // Monograma animado del final. Deja '' para usar las iniciales en texto.
    imagenMonograma: 'assets/images/monograma.webp',
    titulo: 'Gracias',
    mensaje: 'Gracias por ser parte de nuestra historia. Te esperamos para celebrar juntos.'
  },

  /* ------------------------------------------------------------------
     COLORES Y TIPOGRAFÍAS
     doradoTexto es una versión más oscura del dorado para textos
     pequeños (mejor legibilidad). Si cambias las tipografías, cambia
     también el enlace de Google Fonts en index.html.
     ------------------------------------------------------------------ */
  tema: {
    colores: {
      marfil: '#F8F5EF',
      champagne: '#E6D8C3',
      dorado: '#B49A67',
      doradoTexto: '#7A6236',
      marmol: '#D4D4D4',
      negro: '#252525'
    },
    fuentes: {
      titulos: "'Cormorant Garamond', Georgia, serif",
      mayusculas: "'Cinzel', Georgia, serif",
      caligrafia: "'Great Vibes', cursive",
      interfaz: "'Montserrat', system-ui, sans-serif"
    }
  }
};
