# Publicar la invitación en GitHub Pages

Resultado: **https://melissaandres-nvg.github.io/Melissa-Andres-2027/**
(si eliges otro usuario, cambia la primera parte y actualiza `og:image` y `og:url` en `index.html`).

## Antes de publicar (pendientes de contenido)

- `assets/audio/boda.mp3` — confirma que la canción esté en la carpeta antes de subir.
- `js/config.js` → nombre y dirección exacta de la iglesia y la recepción, nombres de padres y padrinos, número de WhatsApp para confirmaciones (`confirmacion.whatsapp`) y `fechaLimite`.
- `js/invitados.js` → reemplaza los invitados de ejemplo (mejor desde el panel con **Exportar invitados.js**).

## 1. Crear la cuenta (lo haces tú)

1. Entra a https://github.com/signup
2. Correo exclusivo de la boda, contraseña segura y usuario. Sugerencias:
   `melissayandres2027` · `MelissaYAndres` · `mya-boda-2027`
3. Verifica el correo con el código que te envía GitHub.
4. Plan **Free**. No agregues método de pago.
5. Recomendado: Settings → Password and authentication → activa la verificación en dos pasos.

## 2. Instalar las herramientas (una sola vez, en Mac)

Abre **Terminal** y pega:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
brew install git gh
```

En Windows: instala https://git-scm.com y https://cli.github.com

## 3. Iniciar sesión (lo haces tú)

```bash
gh auth login
```

Elige: **GitHub.com → HTTPS → Yes → Login with a web browser**. Copia el código de 8 caracteres, presiona Enter, pégalo en el navegador y autoriza. No se guarda ninguna contraseña en el proyecto.

## 4. Subir y publicar

Descomprime la carpeta `invitacion-boda` (por ejemplo en Descargas) y pega en Terminal:

```bash
cd ~/Downloads/invitacion-boda
git init -b main
git add .
git commit -m "Invitación de boda Melissa y Andrés"
gh repo create Melissa-Andres-2027 --public --source=. --push
gh api -X POST "repos/$(gh api user -q .login)/Melissa-Andres-2027/pages" -f build_type=workflow
gh run watch
```

En 1–2 minutos el sitio queda publicado con HTTPS. Comprueba:

```bash
open "https://$(gh api user -q .login).github.io/Melissa-Andres-2027/"
```

## 5. Publicar cambios después

Reemplaza los archivos modificados en la carpeta y ejecuta:

```bash
cd ~/Downloads/invitacion-boda
git add .
git commit -m "Actualización"
git push
```

GitHub Actions vuelve a publicar automáticamente.

## 6. Activar los pases QR y el control de acceso

Los pases QR y `acceso.html` necesitan la modalidad en línea (Supabase, plan gratuito). Hazlo **antes de enviar las invitaciones**: si cambias de modalidad después, los enlaces siguen funcionando, pero los QR solo existen en Supabase.

### 6.1 Base de datos

1. Crea un proyecto en https://supabase.com (plan Free, región *East US* o la más cercana).
2. **SQL Editor → New query** → pega TODO `supabase/esquema.sql` → **Run**.
3. Nueva consulta → pega TODO `supabase/acceso.sql` → **Run**. (Se puede volver a ejecutar sin perder datos).
4. **Authentication → Users → Add user** para cada persona, con «Auto Confirm User» marcado:
   - los novios (administradores),
   - cada persona de la entrada (operadores de acceso),
   - quien reciba los regalos (operadores de regalos). Usa una contraseña distinta para cada uno.
5. En el SQL Editor, convierte tu cuenta en administradora (una sola vez):
   ```sql
   select public.asignar_rol_inicial('tu@correo.com', 'admin');
   ```
   A los operadores asígnalos desde el panel → **Usuarios** (el correo debe existir en el paso 4): *Operador de acceso* o *Operador de regalos*.

### 6.2 Conectar el sitio

1. Supabase → **Project Settings → API**: copia *Project URL* y la clave **anon public**.
2. En `js/config.js` → `datos`:
   ```js
   datos: {
     modo: 'supabase',
     capacidadEvento: 250,
     supabase: { url: 'https://xxxx.supabase.co', anonKey: 'eyJ…' }
   }
   ```
   La clave anon es pública por diseño (la protegen las políticas RLS). **Nunca** pegues la clave `service_role`.
3. Si tenías invitados en modo local: antes de cambiar, en el panel usa **Exportar JSON**; después de cambiar, inicia sesión y usa **Importar JSON**. Cada invitado recibe automáticamente su folio (MA-0001…) y su token QR.
4. En el panel usa **Exportar invitados.js** (irá con la lista vacía) y reemplaza `js/invitados.js`, para que ningún nombre quede en un archivo público.
5. Publica los cambios (paso 5).

### 6.3 Probar antes del evento

1. Abre el panel (`/admin/`), crea un invitado de prueba y ábrelo con **Ver**: al final de la invitación aparece su **Pase digital** con QR, folio, fecha, tipo y pases. Prueba **Descargar imagen**, **Descargar PDF** y **Compartir por WhatsApp**.
2. En otro celular abre `https://TU-USUARIO.github.io/Melissa-Andres-2027/acceso.html`, inicia sesión como operador, toca **Activar cámara** y escanea el pase:
   - **Verde**: válido. Elige cuántas personas entran y toca **Registrar ingreso**. Espera la palomita «Ingreso registrado» antes de dejar pasar.
   - **Amarillo**: revisar (confirmación pendiente, ingreso parcial o ya entraron los confirmados). Se puede registrar hasta el total de pases autorizados.
   - **Rojo**: código inválido, cancelado o pases agotados. No se puede registrar.
3. En el panel, el bloque **Control de acceso · en vivo** se actualiza solo. Usa **Accesos → Corregir** para deshacer la prueba (pide motivo y queda en auditoría) o elimina al invitado de prueba.

### 6.3b Entrega de regalos (`regalos.html`)

- Usa **el mismo QR** del pase. Registrar un regalo **no consume pases de acceso**.
- Inicia sesión una cuenta con rol *Operador de regalos* (o administrador). Un operador de acceso no puede entrar aquí, y viceversa.
- **Verde**: aún no entrega regalo. Elige cuántos regalos recibe (1 a 20), una descripción opcional (sobre, caja…) y toca **Registrar entrega**.
- **Amarillo**: ese pase ya registró regalos (muestra cuántos y a qué hora). Se puede registrar otro si de verdad trae más.
- **Rojo**: pase cancelado o código no reconocido.
- El panel muestra *Regalos entregados*, *Regalos pendientes* y cada entrega en el historial en vivo. Un administrador puede corregir el total desde **Accesos** (con motivo, queda en auditoría).

### 6.4 Instalar la app de acceso en los celulares

- **iPhone (Safari)**: abre `acceso.html` → botón Compartir → **Agregar a inicio**.
- **Android (Chrome)**: abre `acceso.html` → menú ⋮ → **Instalar app** (o el botón *Instalar app* en Contingencia).
- Lo mismo con `regalos.html` en el celular de la mesa de regalos (se instala como una app aparte: «Regalos M&A»).
- Permite el uso de la cámara cuando lo pida. Funciona con la cámara trasera de cualquier celular o tablet; no se necesita equipo adicional.

### 6.5 El día de la boda

- **Un día antes y en la mañana**: abre el panel y `acceso.html` en cada celular. En el plan gratuito, Supabase pausa los proyectos que pasan varios días sin actividad; abrirlo lo mantiene activo.
- En cada celular de la entrada: **Contingencia → Actualizar lista** con internet (también se actualiza sola cada 5 minutos). Opcional: **Imprimir lista** y llevarla en papel.
- Celulares cargados, brillo alto, datos móviles activos además del Wi-Fi del lugar.
- Varios operadores pueden escanear al mismo tiempo: el servidor registra los ingresos de forma atómica y nunca permite pasar del total autorizado, aunque dos personas escaneen el mismo QR en el mismo segundo.
- Al terminar: panel → **Reporte final CSV** e **Historial CSV**.

### 6.6 Si se cae internet

- La barra superior cambia a **Sin conexión** y aparece un aviso rojo. Registrar queda bloqueado: la app **nunca** muestra un ingreso como registrado si el servidor no lo confirmó.
- Si se pierde la respuesta justo al registrar, aparece «No se confirmó el registro» con **Reintentar**. El reintento usa la misma clave de idempotencia: si el primer intento sí llegó, no se duplica.
- Mientras tanto: **Buscar** o **Contingencia** consultan la lista guardada en el celular. Anota en papel folio, personas y hora.
- Al volver la conexión: busca cada folio y registra lo anotado con la observación «Captura manual».

**¿Por qué no hay registro sin conexión?** Un modo offline real requeriría que cada celular guarde ingresos en una cola local y los envíe después. Para evitar duplicados habría que (1) generar una clave de idempotencia por cada ingreso al momento de capturarlo y reenviar siempre la misma, y (2) repartir de antemano los lugares disponibles entre los celulares, porque dos dispositivos sin conexión no pueden saber lo que registró el otro: sin ese reparto, una familia con 4 pases podría entrar dos veces por puertas distintas. Al reconectar, el servidor aceptaría cada ingreso de la cola con `registrar_ingreso` (que ya rechaza excedentes y repetidos) y los rechazados quedarían marcados para revisión. Como en una boda el riesgo es bajo y la lista manual es más clara para el personal, se eligió no registrar sin conexión. La base ya está preparada (idempotencia y validación en el servidor) por si después se quiere agregar.

### 6.7 Roles y permisos

| Rol | Puede | No puede |
|---|---|---|
| Administrador | Todo: invitados, pases, cancelar/regenerar QR, corregir accesos (con motivo), roles, reportes y auditoría | Quitarse su propio rol |
| Operador de acceso | Escanear, buscar, registrar ingresos, ver pases disponibles e historial | Cambiar pases asignados, editar o borrar registros, ver la tabla completa, registrar regalos |
| Operador de regalos | Escanear el mismo QR, buscar, registrar entregas de regalos e historial de regalos | Registrar ingresos, cambiar pases, corregir o borrar registros, ver la tabla completa |
| Invitado (sin cuenta) | Ver solo su invitación y su pase con el código aleatorio de su enlace, confirmar asistencia y descargar su QR | Ver a otros invitados |

Todo se valida en el servidor (funciones de PostgreSQL + RLS), no solo en JavaScript.

### 6.8 Pruebas automáticas (opcional, para desarrolladores)

- Reglas del semáforo y utilidades: `node tests/acceso-logica.test.js`
- Base de datos (RLS, idempotencia, concurrencia con dos conexiones simultáneas): ver instrucciones en `tests/sql/test_sql.py`.

## Seguridad

- `.gitignore` excluye credenciales, archivos `.env` y respaldos JSON del panel (que contienen teléfonos y notas).
- La publicación se detiene si encuentra un respaldo privado o una clave `service_role`.
- El repositorio es público (requisito de GitHub Pages gratis). `js/invitados.js` solo contiene nombres, tipo y pases; nunca teléfonos ni estados.
- El panel en modalidad local no tiene contraseña, pero tampoco datos: los invitados viven solo en el navegador de tu computadora.
- El QR solo contiene `MA27:` + un token aleatorio de 144 bits: ningún nombre ni cantidad de pases. Si un pase se comparte por error, cancélalo o regenéralo desde el panel.
- `acceso.html` y `admin/` exigen iniciar sesión en modalidad en línea; sin una cuenta con rol, Supabase no entrega ningún dato.
- La lista de contingencia (nombres y pases) solo se guarda en los celulares de los operadores y se borra al cerrar sesión.
