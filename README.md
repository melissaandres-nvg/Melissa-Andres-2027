# Invitación digital de boda religiosa

Sitio estático (HTML, CSS y JavaScript sin frameworks) listo para publicarse gratis en Netlify, GitHub Pages o Cloudflare Pages.

> Todos los nombres, direcciones, teléfonos y cuentas incluidos son **datos ficticios de ejemplo**. Reemplázalos antes de publicar.

## Estructura

```text
invitacion-boda/
├── index.html          Estructura base y metadatos para compartir
├── README.md
├── acceso.html         Control de acceso con QR (celular/tablet, instalable)
├── regalos.html        Entrega de regalos con el mismo QR (no consume pases)
├── admin/              Panel de invitados, pases y dashboard de acceso
├── supabase/esquema.sql  Base de datos para la modalidad en línea
├── supabase/acceso.sql   Migración: pases QR, roles, accesos y auditoría
├── vendor/             Librerías incluidas (QR, lector QR, Supabase)
├── tests/              Pruebas automáticas (opcional)
├── css/styles.css      Estilos (no es necesario editarlos)
├── js/
│   ├── config.js       ← TODA la información editable
│   ├── invitados.js    ← Tipos de invitado y lista pública (la exporta el panel)
│   ├── datos.js        Lectura de invitados (local o Supabase)
│   ├── pase-qr.js      Pase digital con QR (PNG, PDF, WhatsApp)
│   ├── acceso.js       Lógica de acceso.html
│   ├── acceso-logica.js Reglas compartidas del control de acceso
│   └── app.js          Lógica (no es necesario editarla)
└── assets/
    ├── images/         Fotografías
    ├── icons/          Favicon
    └── audio/          Música (boda.mp3)
```

## 1. Editar textos y datos

Abre `js/config.js` con cualquier editor de texto (Bloc de notas, TextEdit en modo texto sin formato o VS Code). Cada bloque está comentado:

- `novios`: nombres, iniciales y hashtag.
- `fechaHora`: fecha y hora de la ceremonia, ej. `'2027-04-17T16:00:00-06:00'`. El `-06:00` es la hora de Ciudad de México.
- `invitacion` y `familia`: mensaje religioso, cita bíblica, padres, padrinos y mensaje personal.
- `ceremonia` y `recepcion`: lugar, hora, dirección y enlace de Google Maps.
- `vestimenta`, `regalos`, `confirmacion`, `musica`, `cierre`.
- `secciones`: cambia a `false` cualquier sección que quieras ocultar (por ejemplo `regalos: false`).
- `tema`: colores y tipografías.

Reglas básicas: conserva las comillas `'...'` y las comas al final de cada línea. Si un texto lleva apóstrofo, escríbelo como `\'`.

### Itinerario

En `itinerario.actividades` cada actividad es una línea:

```js
{ hora: '19:30', titulo: 'Cena', descripcion: 'Menú de tres tiempos.', icono: 'cena' },
```

- **Agregar**: copia una línea y modifícala.
- **Eliminar**: borra la línea completa.
- **Reordenar**: mueve la línea; se muestran en el orden del archivo.
- **Iconos disponibles**: `iglesia`, `cruz`, `anillos`, `copa`, `corazon`, `cena`, `musica`, `estrella`, `regalo`, `camara`, `pastel`, `reloj`.

### Enlace de Google Maps

En Google Maps busca el lugar → **Compartir** → **Copiar vínculo** y pégalo en `mapa`.

### WhatsApp para confirmaciones

En `confirmacion.whatsapp` escribe el número con código de país y sin espacios. México: `52` + 10 dígitos, ej. `525512345678`. El formulario valida los campos y abre WhatsApp con el mensaje armado; la confirmación cuenta cuando el invitado lo envía. Después de `fechaLimite` el formulario se cierra automáticamente.

## 2. Reemplazar fotografías

Guarda tus fotos en `assets/images/` con los mismos nombres (`portada.webp`, `iglesia.webp`, `recepcion.webp`, `novios-01.webp`…) o cambia las rutas en `config.js`. Mientras falte una foto, la invitación muestra un marcador con el nombre del archivo esperado.

- Las fotos se recortan con `object-fit: cover`, nunca se deforman. En la portada puedes ajustar el encuadre con `portada.enfoque` (ej. `'center 20%'` para subir el encuadre y no cortar rostros).
- En la galería indica `orientacion: 'vertical'` u `'horizontal'` para cada foto.
- Recomendado: formato WebP, 1600–2000 px en el lado largo, menos de 400 KB. Puedes convertir en https://squoosh.app.

## 3. Cambiar la música

Coloca tu archivo en `assets/audio/boda.mp3` o cambia `musica.archivo`. Por políticas de los navegadores móviles, la música solo inicia después de que el invitado presiona «Abrir invitación». `musica.repetir: true` la reproduce en bucle.

## 4. Vista previa al compartir por WhatsApp (Open Graph)

WhatsApp no ejecuta JavaScript, por eso estos datos se editan directamente en `index.html` (etiquetas `og:`):

1. Crea `assets/images/og-imagen.jpg` de 1200 × 630 px.
2. Cambia `og:title`, `og:description` y `description`.
3. Sustituye `https://TU-SITIO.netlify.app/` por la dirección real de tu sitio en `og:image` y `og:url` (deben ser URL completas).

WhatsApp guarda en caché la vista previa; si la cambias después de compartir, puede tardar en actualizarse.

## 5. Probar en tu computadora

Abre `index.html` con doble clic. Para probar exactamente como en internet, desde la carpeta ejecuta `python3 -m http.server` y visita `http://localhost:8000`.

## 6. Publicar gratis

### Netlify (lo más sencillo)
1. Entra a https://app.netlify.com/drop.
2. Arrastra la carpeta `invitacion-boda` completa.
3. En **Site configuration → Change site name** elige un nombre, ej. `valentina-y-santiago`.
4. Actualiza las URL de Open Graph en `index.html` y vuelve a arrastrar la carpeta.

### GitHub Pages
1. Crea un repositorio público y sube el contenido de la carpeta (con `index.html` en la raíz).
2. **Settings → Pages → Branch: main / root → Save**.
3. Tu sitio quedará en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

### Cloudflare Pages
1. https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Upload assets**.
2. Sube la carpeta y publica.

## Compatibilidad

Diseño mobile first probado para iPhone (Safari), Android (Chrome), iPad/tablets y navegadores de escritorio en Windows y Mac. Respeta la preferencia de «movimiento reducido» del sistema operativo.


## Invitados, pases y panel de administración

Una sola invitación pública se personaliza con `?invitado=CÓDIGO`:

- `index.html` → invitación general.
- `index.html?invitado=k7Qm2xPa` → por ejemplo, padrinos de lazo.

Con un código válido y activo, la invitación:

1. Muestra el nombre del invitado en la pantalla del sello.
2. Agrega después de la portada la tarjeta personalizada (título, saludo, agradecimiento, firma, iniciales y fecha).
3. En la confirmación muestra su **pase de acceso** dorado con la cantidad de pases animada y el texto «Hemos reservado especialmente para ustedes N pases de acceso».
4. Permite confirmar de 1 a N personas, indicar que no asistirá (0), escribir los nombres de los asistentes y un mensaje.
5. Envía por WhatsApp: nombre, tipo de invitado, código, pases asignados, confirmados, no utilizados, asistentes y mensaje.

Si el código no existe o está desactivado, se muestra la invitación general.

### Elegir la modalidad

En `js/config.js` → `datos`:

```js
datos: {
  modo: 'local',          // 'local' o 'supabase'
  capacidadEvento: 250,
  supabase: { url: '', anonKey: '' }
}
```

**Local (predeterminada).** Sin servidor ni costo.
- El panel guarda los invitados en el navegador de tu computadora (localStorage).
- Los cambios **no se reflejan automáticamente** en la invitación pública: usa **Exportar invitados.js**, reemplaza `js/invitados.js` y súbelo a GitHub.
- Las confirmaciones llegan solo por WhatsApp; registra el estado de cada invitado en el panel (Editar → Seguimiento).
- `js/invitados.js` es público. El panel exporta solo lo necesario (sin teléfonos, estados ni notas), pero los nombres de la lista sí pueden leerse.
- Si borras los datos del navegador o cambias de computadora, perderás lo que no hayas respaldado: usa **Exportar JSON** con frecuencia y **Importar JSON** para restaurar.

**En línea (Supabase).** Confirmaciones en tiempo real y lista privada.
1. Crea un proyecto en supabase.com y ejecuta `supabase/esquema.sql` en el SQL Editor.
2. Authentication → Users → **Add user** con tu correo y contraseña.
3. Autoriza tu correo: `insert into public.administradores (email) values ('tu@correo.com');`
4. Copia la URL y la clave **anon public** (Project Settings → API) en `datos.supabase` y cambia `modo` a `'supabase'`. Nunca uses la clave service_role.
5. Exporta `invitados.js` desde el panel (la lista irá vacía) y súbelo, para que no quede ningún invitado en el archivo público.
6. Para pasar tus invitados locales a Supabase: en modo local usa **Exportar JSON**; cambia a Supabase, inicia sesión y usa **Importar JSON**.

Seguridad en línea: la tabla tiene RLS. El público no puede listar invitados, solo pedir uno por su código aleatorio. El servidor rechaza confirmaciones que superen los pases asignados. Solo los correos en `administradores` pueden entrar al panel.

### Usar el panel

Abre `admin/index.html` (en tu sitio publicado o con doble clic en tu computadora).

- **Indicadores**: invitaciones registradas, pases asignados, confirmados, pendientes, rechazados (incluye pases no utilizados en confirmaciones parciales), porcentaje de confirmación, padrinos y madrinas, capacidad del evento y lugares por asignar. Solo cuentan las invitaciones activas.
- **Tabla**: busca por nombre o código y filtra por tipo y estado. En celular se muestra como tarjetas.
- **+ Nuevo invitado**: nombres (uno por línea), tipo, pases, saludo, título, mensaje personalizado, foto, teléfono de WhatsApp y estado. El código aleatorio se genera solo.
- **Editar**: cambia cualquier dato, modifica los pases, regenera el código (el enlace anterior deja de funcionar) o elimina al invitado.
- **Copiar enlace**, **WhatsApp** (abre el chat con el mensaje listo; si el invitado tiene teléfono, va directo a él) y **Ver** (vista previa de su invitación).
- **Ajustes**: dirección pública del sitio (ej. `https://usuario.github.io/boda/`) y el mensaje para compartir. Variables: `{nombres}`, `{pases}`, `{participacion}`, `{enlace}`.

### Tipos de invitado

Están en `js/invitados.js` → `tipos`. Para crear uno nuevo copia un bloque, cambia la clave (ej. `cojines`) y escribe `titulo`, `participacion`, `mensaje`, `icono` y `padrino: true` si debe contarse como padrino. En el mensaje puedes usar `{nombres}`, `{novia}` y `{novio}`. Aparecerá automáticamente en el panel.

Iconos: lazo, anillos, arras, velacion, biblia, rosario, ramo, banda, musica, pastel, madrina, familia, sobre, corazon, cruz, copa, estrella, iglesia.

### Privacidad

En GitHub Pages cualquier archivo del repositorio puede abrirse si alguien conoce su dirección, incluido `admin/`. En modalidad local el panel no tiene contraseña: si prefieres que no esté publicado, saca la carpeta `admin/` del repositorio y úsala desde tu computadora (debe estar junto a `js/` y `index.html`). En modalidad en línea el panel pide inicio de sesión y los datos están protegidos por el servidor.


## Pases QR y control de acceso

Con la modalidad en línea (Supabase) cada invitación personalizada muestra al final un **Pase digital** con código QR, folio, fecha, tipo de invitado y pases autorizados, que el invitado puede descargar (PNG o PDF) o compartir por WhatsApp. En modo local se muestra una **muestra** marcada como tal.

- **`acceso.html`**: app para la entrada (se instala como PWA). Inicia sesión, escanea con la cámara o busca por nombre o folio, muestra el semáforo verde/amarillo/rojo con sonido y vibración, y registra ingresos parciales. Escanear solo consulta: el ingreso se registra al confirmar cuántas personas entran.
- **`regalos.html`**: misma app en modo regalos para la mesa de regalos. Usa el mismo QR, registra cuántos regalos entrega cada pase y no consume pases de acceso.
- **Panel**: dashboard en tiempo real (incluye regalos entregados y pendientes, e historial de movimientos de acceso y regalos), pase QR por invitado (ver, descargar, cancelar, regenerar), corrección de accesos con auditoría, usuarios y roles, reporte final y historial en CSV.
- **Servidor**: `registrar_ingreso()` es atómica (`SELECT … FOR UPDATE`) e idempotente; nunca permite más ingresos que pases asignados, aunque dos operadores escaneen a la vez.

Configuración en `js/config.js` → `paseDigital` y `acceso`. Activación paso a paso, roles, uso el día del evento y qué hacer sin internet: **`PUBLICAR.md` → sección 6**.
