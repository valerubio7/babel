# Babel — Arquitectura

Leé primero `docs/product.md`. Este documento explica cómo está construido Babel y por qué.

## Stack

| Tema | Elección | Por qué |
| --- | --- | --- |
| Runtime y paquetes | **Bun** | Un solo binario para instalar dependencias, correr scripts y ejecutar la app. |
| Framework | **Next.js** (App Router, TypeScript) | Full-stack en un solo proceso: Server Components para leer, Server Actions para escribir. |
| Base de datos | **Postgres** | Una app multiusuario necesita una base de datos real. Corre como servicio de base de datos en Dokploy. |
| ORM | **Drizzle** | SQL tipado sin motor en runtime. Las migraciones son archivos SQL planos que se pueden leer. |
| Auth | **Better Auth** | Self-hosted; guarda sesiones y usuarios en nuestro propio Postgres a través de su adapter de Drizzle. |
| Imágenes | **Disco local** + **sharp** | Las portadas se guardan en un volumen del servidor. Sin servicios externos de storage. |
| Estilos | **Tailwind CSS** | Viene con el starter de Next.js. Los design tokens viven en variables CSS. |
| Deploy | **Dokploy** en un servidor propio | La app corre como contenedor Docker; Postgres y el volumen de portadas viven en el mismo servidor. |

## Vista general del sistema

```
Navegador ──► Dokploy (servidor propio) ──► contenedor Next.js (Bun)
                                              ├─ Server Components ──► Drizzle ──► Postgres
                                              ├─ Server Actions    ──► Drizzle / disco
                                              ├─ /api/auth/*       ──► Better Auth ──► Postgres
                                              ├─ /covers/*         ──► disco (volumen COVERS_DIR)
                                              └─ pipeline de portadas ──► Open Library (fetch)
                                                                      ──► sharp (decodificar, redimensionar, medir)
                                                                      ──► disco (guardar)
```

## Modelo de datos

```
user (tablas de Better Auth: user, session, account, verification)
  │ 1
  │
  │ n
book ─────────────── n ┬ book_author ┬ n ─────────────── author
  id          uuid pk  │ book_id     │                   id         uuid pk
  user_id     fk       │ author_id   │                   user_id    fk
  title       text     │ position    │                   name       text
  status      enum     └─────────────┘                   unique(user_id, name)
  format      enum
  cover_key   text      -- ruta relativa a COVERS_DIR
  cover_width  int      -- píxeles, después de procesar
  cover_height int
  created_at  timestamptz  -- "fecha de registro"
  updated_at  timestamptz
```

- `status`: enum de Postgres `pending | reading | finished`, por defecto `pending`.
- `format`: enum de Postgres `physical | digital`.
- `created_at` *es* la fecha de registro. No hay una columna aparte.

### Decisión: autores en una tabla, no en un `text[]`

Una columna `authors text[]` en `book` sería el modelo más chico, y se evaluó. Elegimos una tabla intermedia con `position` porque:

- el orden de los autores importa y queda explícito;
- "todos los libros de Borges" es una vista natural para un registro, y se resuelve con un join indexado común;
- corregir un nombre de autor mal escrito actualiza todos sus libros de una vez.

Los autores pertenecen a un usuario (`author.user_id`) y nunca se comparten entre registros. El error de tipeo de una persona nunca aparece en los datos de otra.

**Sugerencias de autores.** Los formularios de alta y de edición reciben los nombres de autor del usuario (`listAuthorNames(userId)` en `queries.ts`: solo sus filas de `author`, ordenadas por nombre; el dueño sale de la sesión en el loader de la página, `NewBookLoader` / `BookDetailLoader`) como prop `authorNames`; no hay ruta de API. El cálculo corre en el cliente con `suggestAuthors(query, names, limit = 5)` (`suggest-authors.ts`, función pura y testeada). Reglas: se normaliza sin tildes ni mayúsculas y con espacios colapsados (igual que la búsqueda de `filters.ts`); cada palabra escrita debe encajar con alguna palabra del nombre (prefijo, contenida o con un error de tipeo: distancia de edición 1, o 2 desde 8 letras, solo para palabras de 4 o más letras); un nombre que ya existe tal cual (normalizado) no sugiere nada y el texto vacío tampoco. Orden: primero los nombres que empiezan con el texto, luego menor costo (prefijo < dentro de la palabra < typo), luego el nombre más corto y por último el orden alfabético. `AuthorInput` es el combobox ARIA de cada fila; sin JavaScript sigue siendo un input de texto.

### Decisión: las dimensiones de la portada viven en la base de datos

La grilla tiene que ubicar cada tarjeta **antes** de que cargue su imagen. Si no, el layout salta a medida que llegan las imágenes. Guardar `cover_width` y `cover_height` permite que el servidor mande la proporción exacta en el primer HTML.

## Pipeline de portadas

Toda portada, buscada o cargada, pasa por el mismo pipeline en el servidor y termina en el disco del servidor.

1. **Obtener los bytes.**
   - *Búsqueda:* el servidor arma la URL de la imagen en `covers.openlibrary.org` a partir de un cover ID que devolvió nuestra propia búsqueda. **El cliente nunca manda una URL.** Manda un cover ID, y el servidor solo descarga de ese host. Eso previene SSRF.
     - La URL es siempre `https://covers.openlibrary.org/b/id/<id>-L.jpg?default=false` (el id tiene que ser un entero positivo seguro; `default=false` hace que una portada inexistente devuelva 404 en vez de un placeholder de 1×1).
     - Open Library redirige esa URL a archive.org. Los redirects se siguen a mano (`redirect: "manual"`, máximo 3) y solo hacia `https`, sin usuario ni puerto, y hacia estos hosts: `covers.openlibrary.org`, `archive.org` y `ia<n>.<xx>.archive.org` / `dn<n>.<xx>.archive.org`. Cadena observada: `covers.openlibrary.org` → `archive.org/download/...` → `ia<n>.us.archive.org/view_archive.php`. Cualquier otro destino se rechaza.
     - Timeout total de 8 s (cadena y cuerpo). El cuerpo se lee en streaming y se corta al pasar 5 MB, sin confiar en `Content-Length`.
   - *Carga desde el disco:* la persona elige un archivo de imagen de su computadora y el formulario lo sube en el mismo envío (`multipart/form-data`, campo `cover`; funciona sin JavaScript). Sirve en dos casos: agregar el libro a mano (`/library/new?manual=1`, el archivo es obligatorio) o reemplazar la portada de la edición elegida. Si el envío trae un archivo no vacío, gana sobre el `coverId`; un archivo vacío cuenta como ausente; sin `coverId` ni archivo, es un error de campo.
     - **Límite: 5 MB**, medido sobre los bytes recibidos (no sobre `file.size`). Un archivo de 5 MB exactos se acepta; uno de un byte más se rechaza con el error "That image is larger than 5 MB.". Para que ese mensaje llegue al formulario, `experimental.serverActions.bodySizeLimit` está en `6mb`: limita el cuerpo HTTP crudo (la portada más los límites multipart y los demás campos), y por encima de eso Next corta la request antes de la acción con un error 500 genérico.
     - **Formatos:** solo rasters que sharp reconozca: JPEG, PNG, WebP, AVIF (sharp lo reporta como `heif`), GIF y TIFF. Las fotos HEIC del iPhone (HEVC) no se aceptan: el sharp incluido no trae decodificador HEVC. **SVG se rechaza** (sharp lo rasterizaría, y un SVG es XML que puede referenciar recursos externos), igual que PDF, HTML y cualquier otra cosa. El MIME type y la extensión declarados se ignoran: manda lo que sharp detecta en los bytes. El mensaje es "That file isn't a supported image (JPEG, PNG, WebP, AVIF or GIF).".
     - Una imagen animada (GIF, WebP) conserva solo el primer cuadro.
     - Si el envío falla (validación, tamaño, formato), el navegador no puede conservar el archivo: el formulario conserva el resto de los valores y avisa que hay que elegir la imagen de nuevo.
2. **Decodificar con sharp.** Si sharp no puede decodificar los bytes, el archivo no es una imagen y se rechaza. Nunca confiamos en el MIME type declarado. sharp rechaza imágenes de más de 50 megapíxeles (`limitInputPixels`) antes de decodificarlas, contra las bombas de descompresión.
3. **Normalizar.** Aplicar la rotación EXIF, redimensionar a un ancho máximo de 800 px (nunca agrandar) y codificar como WebP.
4. **Medir.** Leer el ancho y alto finales y guardarlos en el libro.
5. **Guardar.** Escribir en `COVERS_DIR/<userId>/<bookId>-<16 hex aleatorios>.webp`. El nombre es único por guardado (nunca se deriva del contenido: dos guardados, aun de los mismos bytes, no comparten clave) y nunca se reescribe, así que el archivo es inmutable y se puede cachear para siempre. Al borrar un libro se borra también su archivo.
6. **Servir.** Un route handler en `/covers/[...path]` lee el archivo del disco y lo devuelve con `Cache-Control: private, max-age=31536000, immutable`. Solo lo entrega si la sesión pertenece al `userId` de la ruta. Las imágenes ya están optimizadas en el paso 3, así que se muestran sin la optimización de `next/image`.

Por qué copiamos las portadas en vez de linkear las de Open Library: su API de portadas es lenta, a veces devuelve placeholders de 1×1 y puede cambiar sus URLs. Un registro no puede tener portadas rotas.

## Búsqueda

No hay página completa para agregar un libro: `/library/new` es siempre una ventana flotante (`BookModal`, la misma del detalle; Server Component `NewBookLoader`) sobre la biblioteca. Desde la biblioteca la abre la ruta interceptora `@modal/(.)new` (la biblioteca sigue montada); en una carga directa, un refresco o una pestaña nueva, la biblioteca (la misma de `/library`) la renderiza el layout de `/library`, que persiste entre `/library`, `/library/<id>` y `/library/new` (una sola instancia: si cada página la renderizara, la ruta anterior oculta por Activity dejaría una segunda copia con ids duplicados), y la ruta no interceptora `@modal/new` abre la misma ventana encima. Las acciones de libros refrescan los datos del layout con `revalidatePath("/library", "layout")` (`detail-actions.ts`). En la ventana la búsqueda usa `next/form` para no salir de ella, y tras guardar la redirección a `/library` la cierra. Llama a `searchEditions` con el término de `?q=` de un formulario GET, así que la búsqueda funciona sin JavaScript y exige sesión como el resto de `(app)`. `searchEditions` consulta `search.json` de Open Library con `fields=title,author_name,cover_i` y `limit=20`, y normaliza los resultados. Si el texto son 10 o 13 dígitos (con guiones o espacios; el ISBN-10 puede terminar en `X`) busca por `isbn`; si no, por `q`. El texto se recorta y debe tener entre 1 y 200 caracteres. Timeout de 8 s; un error, una respuesta no 2xx o una respuesta mal formada lanzan `OpenLibraryError`, que la página muestra como "Search is unavailable right now".

**Vuelo del libro (ventana del detalle).** Al abrir un libro desde la grilla, `BookModal` llama a `use-book-flight.ts`: un clon del libro 3D de la tarjeta (el `.book-stage`, dentro de un `.book-flyer` fijo del tamaño de su hueco) vuela con WAAPI (solo `transform` y `opacity`, técnica FLIP con `flipTransform` de `features/books/flip.ts`) hasta la portada del detalle (`data-flight-cover`) mientras gira de la pose 3D a frente; la tarjeta queda oculta mientras el libro está fuera, y la ventana solo aparece con un fundido alrededor. Cerrar (Close, Esc, scrim o atrás del navegador: todos desmontan la ventana) lo hace volver al hueco; un estado de módulo asegura un solo vuelo (cerrar durante la apertura parte de donde está el libro). Sin tarjeta de origen, sin portada en la vista (edición, carga directa, "Add book"), con la portada fuera de la vista de la ventana o con `prefers-reduced-motion`, no hay vuelo y queda la animación de la ventana de siempre. No se usó la View Transitions API: no encaja con la navegación de la ruta interceptora ni con el cierre por desmontaje.

```ts
type EditionCandidate = {
  coverId: number;          // cover id de Open Library
  title: string;
  authors: string[];
  coverPreviewUrl: string;  // solo para el selector; nunca se guarda
};
```

Los resultados sin `cover_i` se descartan, y los repetidos (mismo `cover_i`) se muestran una sola vez: para los libros sin portada queda la carga desde el disco ("Add it manually", `?manual=1`). La búsqueda corre en el servidor, así el cliente ve una forma estable y el límite por usuario (ver Reglas de seguridad) vive en un único lugar. Cada request a Open Library lleva `User-Agent: Babel/1.0 (+<origen de BETTER_AUTH_URL>)`, nunca un contacto personal.

Si la persona ya eligió una edición (`?pick=<coverId>`) y Open Library falla, el límite de búsquedas se agotó o la edición ya no aparece en los resultados, la página igual muestra el formulario de edición, armado con el cover id (la vista previa se deriva de él), con título y autores vacíos (o los que se enviaron) y la nota "We couldn't reload this edition's details. Fill them in or search again.". Un `pick` que no es un cover id válido se ignora.

### Guardar el libro

La Server Action `createBook` recibe `coverId`, `title`, `status`, `format` y `submissionToken` una vez cada uno, y los autores como campos `author` repetidos (el orden se mantiene; los vacíos se descartan y los repetidos se quitan sin distinguir mayúsculas). Valida con Zod: título de 1 a 300 caracteres, de 1 a 10 autores de hasta 200 caracteres (ni el título ni los autores pueden tener el carácter NUL, que Postgres no admite en texto), enums y, si no hay archivo, `coverId` entero positivo. La portada llega como `coverId` **o** como archivo `cover` (ver Carga desde el disco); sin ninguno de los dos devuelve "Choose an edition or upload a cover image.". El dueño sale siempre de la sesión. Si algo falla, devuelve los errores por campo y los valores enviados, sin lanzar. Después obtiene la portada (la decodifica del archivo subido, o la descarga de Open Library y la procesa), escribe el archivo y, en una transacción, crea los autores del usuario (reusa los que ya existen), el libro y las filas de `book_author`. Si la base falla, borra el archivo escrito.

### Editar y borrar

`getBook(userId, bookId)` devuelve un libro con sus autores en orden, o `null` si el id no es un uuid, no existe o es de otra persona (indistinguibles: la página responde 404). Las tres Server Actions de `actions.ts` tienen la forma `(prev, formData)`, así funcionan como form post sin JavaScript y con `useActionState`; el dueño sale de la sesión y el único id que llega del cliente es `bookId`, que siempre se verifica con `where id = ? and user_id = ?`. Un libro desconocido o ajeno devuelve `{ error: "Book not found.", notFound: true }` y no escribe ni borra nada.

- **`updateStatus`** (`bookId`, `status`): cambia solo el estado y devuelve `{ message: "Saved: Finished" }`; un estado inválido devuelve `{ error }`. Sin fechas: solo se guarda el estado actual.
- **`updateBook`** (`bookId` y los campos de `createBook`, sin `submissionToken`): mismas reglas de validación y mismos mensajes. La portada es opcional: un archivo `cover` no vacío gana, si no un `coverId` de Open Library, y sin ninguno se conserva la actual. El límite de altas (10 por minuto) se cuenta **solo cuando cambia la portada**, porque es lo que descarga o decodifica. Orden: se escribe el archivo nuevo (clave única); una transacción bloquea la fila con `SELECT … FOR UPDATE` (esa lectura fija la clave vieja, así que ediciones y borrados concurrentes del mismo libro hacen cola), actualiza el libro y reemplaza sus filas de `book_author` (autores nuevos con upsert, como en el alta); recién después del commit se borra el archivo viejo. Si la base falla, o el libro ya no existe, se borra el archivo nuevo y quedan intactos la fila y el archivo viejo. Sin cambio de portada no se toca ningún archivo; con cambio, aunque los bytes sean iguales, la clave es nueva y la vieja se borra. Si el borrado del archivo viejo falla solo se registra con `errorSummary` (nunca se toca el nuevo). Al terminar redirige a `/library/<id>`. En la misma transacción se borran los autores de la persona que ya ningún libro suyo usa (también al borrar un libro), así las ediciones no hacen crecer la tabla `author` sin límite.
- **`deleteBook`** (`bookId`): borra la fila (las filas de `book_author` caen en cascada) y, en la misma transacción, los autores de la persona que ya ningún libro suyo usa; después del commit borra el archivo de portada; si ese borrado falla solo se registra con `errorSummary`. Redirige a `/library`.

## Grilla de filas justificadas

- **Algoritmo de layout:** filas justificadas (`src/features/books/grid-layout.ts`), calculadas en un componente cliente chico (`CoverGrid`) a partir de las proporciones conocidas y el ancho del contenedor. El alto objetivo de portada es 450px (230px bajo 600px de ancho). Cuando el próximo libro haría pasar la fila del ancho, la fila lo incluye (y se achica) o lo deja para la siguiente (y se agranda), lo que deje su alto más cerca del objetivo; después ajusta su alto para llenar el ancho justo. Los botones − y + de la biblioteca multiplican el alto objetivo por uno de 6 niveles (`ZOOM`: 0.6 a 1.3, por defecto 1); el nivel se guarda en `localStorage` (`babel:cover-zoom`), así que es por navegador, y el servidor renderiza siempre con el nivel por defecto. La última fila queda a ese alto, alineada a la izquierda. Cada fila mide lo que su tarjeta más alta (el título ocupa una o dos líneas). Cada tarjeta se posiciona en absoluto con `transform: translate(x, y)`.
- **El orden en pantalla es el orden por fecha**, de izquierda a derecha y de arriba abajo. Antes era masonry "primero la columna más corta", que conservaba el orden del DOM pero no el visual: un libro podía verse antes que otro más nuevo.
- **El orden del DOM se mantiene cronológico.** Se descartó CSS `columns` porque ordena los elementos de arriba hacia abajo por columna, lo que rompe tanto el orden de lectura como el orden de tabulación del teclado.
- **Movimiento:** cuando cambian los filtros, las tarjetas se mueven con una transición CSS de `transform`. Con `prefers-reduced-motion` saltan sin transición.
- **SSR:** el servidor renderiza las tarjetas con su proporción en una grilla CSS simple de respaldo. Después el cliente la convierte en filas justificadas, así que no hay pantalla en blanco antes de la hidratación.

## Estructura del proyecto

```
src/
  app/
    (auth)/sign-in/page.tsx
    (auth)/sign-up/page.tsx
    (app)/library/layout.tsx      # la biblioteca (una sola instancia) + el slot @modal
    (app)/library/page.tsx        # no renderiza nada: solo comprueba la sesión
    (app)/library/new/page.tsx    # igual que page.tsx: no hay página completa
    (app)/library/new/NewBookLoader.tsx  # el contenido de la ventana: búsqueda + carga desde el disco
    (app)/library/@modal/new/page.tsx    # la ventana sobre la biblioteca en una carga directa
    (app)/library/@modal/(.)new/page.tsx # la misma ventana al abrirla desde la biblioteca
    (app)/library/[bookId]/page.tsx       # igual que page.tsx: no hay página completa
    (app)/library/@modal/[bookId]/page.tsx    # la ventana del libro en una carga directa
    (app)/library/@modal/(.)[bookId]/page.tsx # la misma ventana al abrirla desde la biblioteca
    api/auth/[...all]/route.ts    # handler de Better Auth
    covers/[...path]/route.ts     # sirve portadas desde COVERS_DIR
  db/
    schema.ts                     # tablas de Drizzle
    auth-schema.ts                # user, session, account, verification (Better Auth)
    index.ts                      # cliente de la base
  lib/
    auth.ts                       # config de Better Auth + helper getSession
    storage.ts                    # leer, escribir y borrar archivos en COVERS_DIR
    covers.ts                     # pipeline de sharp
    openlibrary.ts                # búsqueda y descarga de portadas
  features/books/
    actions.ts                    # Server Actions (crear, actualizar, borrar)
    queries.ts                    # lecturas, siempre filtradas por userId
    components/                   # CoverGrid, BookCard, StatusPill...
drizzle/                          # migraciones SQL generadas
```

La regla para `features/`: el código que sabe de libros vive ahí. `lib/` contiene la infraestructura que no sabe qué es un libro.

## Reglas de seguridad

1. **Toda consulta se filtra por el usuario de la sesión.** `queries.ts` y `actions.ts` leen el `userId` de la sesión, nunca del input. Un id de libro que llega del cliente siempre se verifica con `where id = ? and user_id = ?`.
2. **Validar todo input de Server Actions** en el borde con Zod: largo del título, cantidad de autores, enums, tamaño de archivo.
3. **Nunca se descargan URLs enviadas por el cliente** (ver Pipeline de portadas).
4. **Las cargas se decodifican antes de guardarse**, y el archivo guardado es siempre nuestro propio WebP re-codificado.
5. **Las rutas de archivo nunca salen del input.** `storage.ts` arma la ruta con `userId`, `bookId` y el sufijo aleatorio, y rechaza cualquier ruta que resuelva fuera de `COVERS_DIR` (path traversal).
6. Los secretos quedan en variables de entorno (`.env.local` en desarrollo, variables del servicio en Dokploy). `.env.example` lista solo los nombres.

7. **Límites por usuario** (clave: el id de la sesión, nunca el input), en la tabla `rate_limit` de Better Auth con otro prefijo de clave (`search|<userId>`, `book-save|<userId>`; las de Better Auth son `<ip>|<ruta>`), ventana fija de 60 s con un único upsert atómico, así que sobreviven a reinicios y se comparten entre instancias:
   - **Búsquedas: 30 por minuto.** Se cuentan en `src/proxy.ts` (corre una vez por request; la página se renderiza dos veces) y el proxy pasa el veredicto a la página en un header interno que borra si lo manda el cliente. Pasado el límite la tarjeta muestra "Too many searches. Try again in a minute." y no se llama a Open Library.
   - **Altas: 10 por minuto** (Open Library o carga), contadas en `createBook` después de validar y antes de descargar o decodificar nada. Pasado el límite: "You're adding books too fast. Try again in a minute.", con los valores conservados y sin escribir ni descargar nada.
   - Las llamadas bloqueadas también cuentan dentro de la ventana, que no se extiende. Si la base falla al contar una búsqueda, se deja pasar (la base ya es necesaria para la sesión).
8. **Alta idempotente.** Cada render del formulario genera un `submissionToken` aleatorio (campo oculto). `createBook` lo guarda en `book.submission_token`, con índice único `(user_id, submission_token)`. Un segundo envío con el mismo token no crea nada y redirige a `/library`: si el primero ya terminó se detecta antes de descargar; si sigue en curso, decide el índice único (se borra el archivo de portada del segundo y se redirige). Los errores de validación no consumen el token: el formulario vuelve con el mismo, y el reenvío corregido funciona una vez. Los libros anteriores tienen el token en `NULL`.
9. **Logs de fallas de portada** con `console.error` y solo resúmenes seguros: la descarga registra "Cover download failed: Could not download the cover (<motivo> at <host>)" (motivo: `status 404`, `timeout`, `too large`, `redirect not allowed`, nombre del error; host: uno de la lista permitida), y la decodificación "Cover decode failed" / "Upload decode failed" con `errorSummary`. Nunca URLs con query, rutas de archivo, tokens ni datos del usuario.
10. **Límite de cuerpo.** `experimental.serverActions.bodySizeLimit: "6mb"` es global (lo necesitan las cargas de portadas) y `/sign-in` y `/sign-up` son públicos. Con un proxy, Next copia y guarda en memoria el cuerpo de cada request hasta `experimental.proxyClientMaxBodySize`; pasado ese tamaño deja de leer, registra una advertencia y sigue con el cuerpo parcial. Está en `6mb` (el default es 10 MB): es el mínimo que no recorta una carga de portada de 5 MB más el multipart, igual al límite de Server Actions. Después, `src/proxy.ts` responde 413 a los POST a `/sign-in` y `/sign-up` con `Content-Length` mayor a 64 KB o ausente (chunked). **El 413 llega después de esa lectura:** un cliente anónimo puede hacer que el servidor guarde hasta 6 MB por request antes del rechazo. El límite real antes de leer el cuerpo va en Traefik (ver "Chequeo de deploy: límite de cuerpo").
11. **Errores de base en `createBook`** (comprobación del token y del límite): se registra solo `errorSummary` (nunca la query ni sus parámetros, que llevan el id de usuario) y la persona ve "We couldn't save the book. Try again." con los valores conservados y nada escrito. Si falla el conteo de una búsqueda, la búsqueda sigue (`Search limit failed: <código>` en el log).
12. **Inicio de sesión con Google sin vinculación implícita.** "Continue with Google" (`/sign-in` y `/sign-up`) es la Server Action `signInWithGoogle`, que llama a `/sign-in/social` por `callAuth` (mismo rate limit que los formularios) y redirige a Google; Better Auth guarda el `state` (cookie firmada + fila en `verification`) y vuelve a `/api/auth/callback/google`, que crea la sesión y redirige a `/library`. Una cuenta de Google nueva crea un usuario; una ya vinculada entra. Como el registro con contraseña no verifica emails, `account.accountLinking.disableImplicitLinking: true`: si ya existe un usuario con ese email sin Google vinculado, Better Auth no vincula ni crea sesión y redirige a `/sign-in?error=account_not_linked`, que muestra "This email already has a Babel account. Sign in with your password." (cualquier otro código: "Google sign-in did not finish. Try again."; el código nunca se muestra). Si no, alguien podría registrar el email de otra persona con su contraseña y quedarse con acceso a la cuenta cuando esa persona entre con Google.

## Entorno

```
DATABASE_URL=            # connection string de Postgres
BETTER_AUTH_SECRET=      # secreto de Better Auth; generalo con: openssl rand -base64 32
BETTER_AUTH_URL=         # URL pública de la app (http://localhost:3000 en desarrollo)
GOOGLE_CLIENT_ID=        # cliente OAuth de Google (docs/deploy.md, paso 3c)
GOOGLE_CLIENT_SECRET=    # su secret
COVERS_DIR=              # carpeta de portadas, p. ej. ./data/covers en desarrollo; en Dokploy, un volumen montado
```

Sin `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` o `DATABASE_URL`, `bun run build` falla; con un build ya hecho, `bun run start` arranca pero todas las requests devuelven 500. `BETTER_AUTH_URL` es obligatoria y en producción debe ser `https://...` (se acepta `http` solo para `localhost` y `127.0.0.1`, p. ej. `next start` local), para que la cookie de sesión sea `Secure`. La app nunca arma su URL base desde el header `Host`.

El rate limit de Better Auth (3 intentos por 10 s en sign-in/sign-up, solo activo con `NODE_ENV=production`) guarda sus contadores en Postgres (tabla `rate_limit`), así que sobreviven a reinicios y redeploys. La clave es la IP del cliente leída de **`x-real-ip`** por defecto, o de **`cf-connecting-ip`** si se arranca con `CLIENT_IP_HEADER=cf-connecting-ip` (Cloudflare Tunnel; solo esos dos valores, validados en `readAuthConfig`; `CLIENT_IP_HEADER` se exporta desde `src/lib/auth.ts`), la misma para `/api/auth/*` y para los formularios, que pasan por `auth.handler` en vez de `auth.api.*` justamente para quedar dentro del límite. Se eligen estos y no `x-forwarded-for` porque este último lo puede extender el cliente; `x-real-ip` (Traefik) y `cf-connecting-ip` (Cloudflare) los fija el proxy y pisan el valor que mande el cliente. Si falta ese header en producción, el límite cae en un único contador compartido y la app lo registra con `console.error` (una vez por proceso).

### Chequeo de deploy: proxy

La app asume **exactamente un proxy inverso** (Traefik de Dokploy) delante, y que ese proxy pone `x-real-ip` (o, con Cloudflare Tunnel, que Cloudflare pone `cf-connecting-ip`: ver "Publicar con Cloudflare Tunnel" en deploy.md) y no confía en headers `X-Forwarded-*`/`X-Real-Ip` que traiga el cliente (comportamiento por defecto de Traefik, sin `forwardedHeaders.trustedIPs`). Después de cada cambio de proxy o de deploy inicial:

1. Mandar `curl -H 'X-Real-Ip: 1.2.3.4' https://<dominio>/api/auth/get-session` y comprobar en la tabla `rate_limit` (o repitiendo 4 intentos de login) que la clave usa la IP real y no `1.2.3.4`.
2. Si aparece una clave `no-trusted-ip|<ruta>` en `rate_limit`, o el log muestra `No x-real-ip header on a sign-in/sign-up request` (formularios) o `Sign-in or sign-up throttled (429) on the shared counter` (formularios, en cada intento frenado) o `Rate limiting could not determine a client IP` (Better Auth), la app está recibiendo tráfico sin pasar por el proxy: corregir antes de abrir al público.

No se pudo verificar el comportamiento de Traefik desde este entorno; el chequeo es la forma de confirmarlo en el servidor.

### Chequeo de deploy: límite de cuerpo

Next no puede rechazar un cuerpo antes de leerlo (ver regla 10), así que el tope de verdad para `/sign-in` y `/sign-up` se pone en Traefik: en Dokploy, un middleware `buffering` con `maxRequestBodyBytes` de unos 64 KB (65536) en un router que cubra solo esas dos rutas (`PathPrefix(`/sign-in`) || PathPrefix(`/sign-up`)`); el resto de la app conserva su límite de 6 MB por las cargas. Ojo: el proxy también cubre `/library/*`, así que un POST anónimo a esas rutas se lee hasta 6 MB antes de que el proxy lo mande a `/sign-in`. Si eso preocupa, Traefik puede exigir la cookie de sesión (`HeaderRegexp` sobre `Cookie`) para los POST a `/library/*` o aplicarles el mismo `buffering` de 6 MB.

1. Mandar `curl -s -o /dev/null -w '%{http_code}' -X POST --data-binary @<archivo de 1 MB> https://<dominio>/sign-in` y comprobar que responde 413 desde Traefik (sin que el log de la app registre la advertencia de `proxyClientMaxBodySize`).
2. Comprobar que un inicio de sesión normal y una carga de portada de 5 MB en `/library/new` siguen funcionando.

## Riesgos aceptados

- **Enumeración de emails en sign-up:** el registro revela si un email ya tiene cuenta (`USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`). Se mitiga con el rate limit por IP. Se revisa cuando exista verificación de email.

## Deploy en Dokploy

Guía paso a paso: [deploy.md](deploy.md). Decisiones:

- **App:** `Dockerfile` multi-stage sobre `oven/bun` (Debian, por los binarios de sharp), usuario no root. Sin `output: "standalone"`: el contenedor necesita `drizzle-orm` y `postgres` para migrar y la app se prueba con `next start` sobre Bun. El build usa valores falsos de entorno solo en su etapa; la imagen final no los lleva.
- **Postgres:** un servicio de base de datos de Dokploy en el mismo servidor. La app lo usa por `DATABASE_URL`.
- **Portadas:** un volumen persistente montado en `COVERS_DIR=/data/covers`. Sin el volumen, cada redeploy borraría las portadas.
- **Migraciones:** el comando de inicio corre `bun run db:migrate:prod` (`scripts/migrate.ts`: valida las variables de auth y aplica las migraciones con `DATABASE_URL`; no usa drizzle-kit ni carga archivos de entorno) y después arranca el servidor; si algo falla, el contenedor sale con error antes de `next start`. Que la versión anterior siga sirviendo depende del health check y del *Update Config* de Swarm (deploy.md, paso 3b). `bun run db:migrate` queda para desarrollo.
- **Backups:** el registro vive en dos lugares, la base y el volumen de portadas. Hay que respaldar los dos; Dokploy tiene backups programados para la base, el volumen necesita su propia copia (ver deploy.md).

## Orden de construcción

1. Scaffold + schema + primera migración *(esta base)*.
2. Auth (Better Auth, página de inicio de sesión, layout `(app)` protegido).
3. Grilla del registro leyendo de la base (datos de seed).
4. Agregar libro: búsqueda en Open Library → elegir → pipeline de portadas → guardar.
5. Agregar libro: carga de la imagen desde el disco.
6. Detalle del libro: cambio de estado y editar; borrar solo desde la vista de edición.
7. Deploy en Dokploy (Dockerfile, Postgres, volumen de portadas, backups).

Cada paso es un PR revisable.
