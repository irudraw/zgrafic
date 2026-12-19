# PrintCRM Web

Editor web **independiente** para ver y editar tus datos de PrintCRM (clientes, pedidos, pagos, archivos, historial) desde cualquier navegador, en cualquier parte — sin depender de tener la extensión instalada ni de haberla usado antes. Puedes empezar de cero directamente desde acá, o seguir usando el mismo respaldo que ya tenías si ya usas la extensión: ambos leen y escriben el mismo archivo (`printcrm-backup.json`) en tu Google Drive, así que lo que hagas en un lado se refleja en el otro.

No necesita instalación ni servidor propio: son 2 archivos (`index.html` y `app.js`) que puedes abrir directo en el navegador o publicar gratis con GitHub Pages.

## Sobre la seguridad: no hace falta restringir por correo

Esta página queda pública en GitHub (cualquiera con el link puede abrirla), pero eso no es un problema real: usa el scope `drive.file` de Google, que solo deja ver los archivos que la propia app creó **dentro de la cuenta de Google con la que cada quien inicia sesión**. Si alguien más abre esta página y se conecta con su propia cuenta, jamás va a poder ver tu archivo `printcrm-backup.json` — es privado en tu Drive, no está compartido con nadie. El aislamiento lo da Google Drive mismo, sin necesidad de ninguna verificación extra.

## Publicar en GitHub Pages (gratis, ~5 minutos)

1. Crea un repositorio nuevo en GitHub (puede ser privado o público).
2. Sube estos dos archivos (`index.html` y `app.js`) a la raíz del repositorio.
3. Ve a **Settings → Pages** del repositorio → en "Source" elige la rama (`main`) y la carpeta raíz (`/`) → Guardar.
4. GitHub te da una URL tipo `https://tu-usuario.github.io/tu-repo/` — esa es la dirección de tu editor. Puedes guardarla como acceso directo en tu celular, tablet o cualquier otra computadora.

## Configurar Google Cloud (una sola vez)

Esta página usa el **mismo Client ID de Google** que ya configuraste para la extensión (está escrito directamente en `app.js`, en la constante `CLIENT_ID` al inicio del archivo — los Client ID son públicos por diseño, a diferencia del Client Secret, que esta página nunca usa ni necesita).

Para que Google la deje usar ese Client ID desde tu nueva URL de GitHub Pages:

1. Entra a [Google Cloud Console](https://console.cloud.google.com/) → tu proyecto → **APIs y servicios → Credenciales**.
2. Abre el cliente OAuth de tipo **"Aplicación web"** (el mismo que usa la extensión).
3. En **"Orígenes de JavaScript autorizados"**, agrega tu URL de GitHub Pages, **sin barra al final**, por ejemplo:
   ```
   https://tu-usuario.github.io
   ```
4. Guardar. Puede tardar unos minutos en aplicarse.
5. Abre tu página, dale **"🔗 Conectar con Google"**, e inicia sesión con tu cuenta de Google (la misma que usas en la extensión, si ya la tienes).

## Primer uso: empezar de cero o seguir con lo que ya tenías

- **Si nunca usaste la extensión (o quieres arrancar desde acá)**: al conectar, la página te va a avisar que no encontró ningún respaldo, y te ofrece un botón **"➕ Empezar de cero"** que crea una base de datos vacía en tu Drive, lista para que agregues tu primer cliente ahí mismo.
- **Si ya usas la extensión**: al conectar, va a encontrar el respaldo que la extensión ya subió, y vas a ver tus datos reales de una vez.

La página usa **tema oscuro**, y la captura también sale en oscuro.

## Qué puedes hacer desde acá (versión resumida, solo lectura)

La edición de clientes, pedidos y pagos se hace en la **extensión**; esta página es un visor rápido que **no escribe nada en Drive** (así nunca pisa los datos de la extensión).

- **Pantalla principal**: pedidos por entregar, clientes con deuda y total por cobrar. Filtros *Por entregar / Con deuda / Todos* y buscador por nombre o número. Cada cliente muestra lo que debe y sus pedidos activos con su estado y lo que falta cobrar de cada uno (los pagos se aplican del pedido más antiguo al más nuevo, igual que en la extensión).
- **Cliente**: pestaña **Pedidos** (por entregar, cotizaciones, entregados; con la miniatura del pedido) y pestaña **Archivos** (galería; clic para ampliar).
- **📸 Captura rápida**: genera una imagen PNG con el nombre del negocio, las imágenes que elijas (toca varias y se arma un **collage** que las acomoda solas **sin recortar ninguna**: dos anchas quedan una arriba y otra abajo, dos altas una al lado de la otra, y las mezcladas se combinan para que cada diseño se vea completo y lo más grande posible; el número en cada miniatura es su orden; también puedes subir varias del equipo), el nombre y número del cliente, los pedidos activos con lo que falta de cada uno y el total que debe. Eliges qué pedidos aparecen y la imagen; después **Descargar**, **Copiar** (para pegar en el chat) o **Compartir** (en celular).

Se necesita el botón **🔄 Recargar** para traer los cambios nuevos que la extensión haya subido a Drive.

## Limitaciones

- Solo un usuario (tu cuenta de Google). La sesión de Google dura cerca de una hora; si se vence, usa "Conectar" otra vez.
- No hay calculadora ni edición: para eso, la extensión.


## Novedades (diseño tipo WhatsApp)
- **Lista como chats de WhatsApp**: avatar con inicial, número/nombre, resumen de pedidos y lo que debe a la derecha (rojo) o "Al día ✔" (verde), con el contador de pedidos por entregar.
- **Al entrar a un cliente**: cabecera de chat con su número, tarjeta grande con **cuánto debe**, y los pedidos como burbujas con su imagen, precio y "Falta S/ …" / "Pagado ✔". Pestañas Pedidos · Archivos · Pagos.
- **Archivos**: 🖼️ diseños agrupados por pedido (solo la última versión), 💳 capturas de pago aparte, miniaturas chicas con "Ver todas".
- **🧮 Calculadora** (botón en la cabecera y en cada cliente): usa los precios de tu respaldo; arma un presupuesto y lo envía con **📲 Enviar por WhatsApp** (abre el chat del cliente con el texto) o 📋 Copiar.
- **💰 Registrar pago**: guarda el pago en tu Drive (carpeta `PrintCRM web acciones`) y la **extensión lo aplica sola** (abierta: en segundos; cerrada: al abrirla). La web se refresca sola cada 15 s cuando Drive cambia. Esta es la única escritura de la web: nunca toca `printcrm-backup.json`.
- Archivos nuevos: `ui-wa.js` y `pricing.js` (súbelos junto a `index.html` y `app.js`).
- **Idéntica a WhatsApp**: en PC se ve como WhatsApp Web (lista de chats a la izquierda, el chat del cliente a la derecha, fondo oscuro con textura, burbujas verdes con hora y ✓✓, separadores HOY / AYER); en el celular se ve como la app (pantalla de lista y, al tocar un cliente, pantalla de chat con flecha ←, botón flotante 🧮 para la calculadora).
- Buscador y filtros fijos arriba de la lista, resumen (por entregar / con deuda / por cobrar) fijo abajo, y barra de desplazamiento fina y oscura.
- El buscador es general: con texto busca en todos los clientes (nombre o número), sin importar el filtro.
- Si buscas un número que no está en la lista, aparece el botón 💬 Ir a WhatsApp para abrir ese número.
- Todos los emojis de la web se muestran como íconos SVG (se convierten solos, también en ventanas y avisos).
- Barra lateral de íconos como WhatsApp Web (💬 Chats, 💰 Deudas, 🧮 Calculadora, 🔄 Recargar): en PC a la izquierda; en celular, barra inferior como la app.
