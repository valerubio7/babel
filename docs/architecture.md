# Babel — Arquitectura

Leé primero `docs/product.md`. Este documento explica cómo está construido Babel y por qué.

## Stack

| Tema | Elección | Por qué |
| --- | --- | --- |
| Framework | **Next.js** (App Router, TypeScript) | Full-stack en un solo deploy: Server Components para leer, Server Actions para escribir. El ecosistema más grande. |
| Base de datos | **Postgres** (Neon) | Una app pública multiusuario sobre hosting serverless necesita una base de datos real accesible por red. Plan gratuito y branches para previews. |
| ORM | **Drizzle** | SQL tipado sin motor en runtime. Las migraciones son archivos SQL planos que se pueden leer. |
| Auth | **Better Auth** | Self-hosted; guarda sesiones y usuarios en nuestro propio Postgres a través de su adapter de Drizzle. Sin costo por usuario. |
| Imágenes | **Cloudflare R2** + **sharp** | Object storage compatible con S3 y sin costo de egress. Las portadas son la parte más pesada de la app, así que el egress importa. |
| Estilos | **Tailwind CSS** | Viene con el starter de Next.js. Los design tokens viven en variables CSS. |
| Hosting | **Vercel** | Cero configuración para Next.js. |

## Vista general del sistema

```
Navegador ──► Next.js en Vercel
                ├─ Server Components ──► Drizzle ──► Postgres (Neon)
                ├─ Server Actions    ──► Drizzle / R2
                ├─ /api/auth/*       ──► Better Auth ──► Postgres
                └─ pipeline de portadas ──► Open Library / Google Books (fetch)
                                        ──► sharp (decodificar, redimensionar, medir)
                                        ──► R2 (guardar)
Navegador ◄── portadas servidas desde el dominio público de R2 (vía next/image)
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
  cover_key   text      -- key del objeto en R2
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
- "todos los libros de Borges" es una vista natural para una colección, y se resuelve con un join indexado común;
- corregir un nombre de autor mal escrito actualiza todos sus libros de una vez.

Los autores pertenecen a un usuario (`author.user_id`) y nunca se comparten entre bibliotecas. El error de tipeo de una persona nunca aparece en los datos de otra, y no hay nada que moderar.

### Decisión: las dimensiones de la portada viven en la base de datos

La grilla masonry tiene que ubicar cada tarjeta **antes** de que cargue su imagen. Si no, el layout salta a medida que llegan las imágenes. Guardar `cover_width` y `cover_height` permite que el servidor mande la proporción exacta en el primer HTML. Es el detalle técnico central del producto.

## Pipeline de portadas

Toda portada, buscada o subida, pasa por el mismo pipeline en el servidor y termina en nuestro propio storage.

1. **Obtener los bytes.**
   - *Búsqueda:* el servidor arma la URL de la imagen a partir de un cover ID de Open Library o un volume ID de Google Books que devolvió nuestra propia búsqueda. **El cliente nunca manda una URL.** Manda un ID, y el servidor solo descarga de una lista de hosts permitidos. Eso previene SSRF.
   - *Subida:* el cliente manda un archivo. Límite: 5 MB, configurado con `serverActions.bodySizeLimit`, porque el valor por defecto de 1 MB queda chico para una foto de celular.
2. **Decodificar con sharp.** Si sharp no puede decodificar los bytes, el archivo no es una imagen y se rechaza. Nunca confiamos en el MIME type declarado.
3. **Normalizar.** Aplicar la rotación EXIF, redimensionar a un ancho máximo de 800 px (nunca agrandar) y codificar como WebP.
4. **Medir.** Leer el ancho y alto finales y guardarlos en el libro.
5. **Guardar.** Escribir en R2 en `covers/<userId>/<bookId>-<contentHash>.webp`. El hash del contenido hace que el archivo sea inmutable, así que se puede cachear para siempre.
6. **Servir.** `next/image` con el dominio público de R2 en `images.remotePatterns`.

Por qué copiamos las portadas en vez de linkear las originales: las APIs externas de portadas son lentas, a veces devuelven placeholders de 1×1 y pueden cambiar sus URLs. Una app de colección no puede tener portadas rotas.

## Búsqueda

Una Server Action consulta `search.json` de Open Library (título, autor, ISBN, cover ID). Si no encuentra nada útil, recurre a la API de Google Books. Los resultados se normalizan a una sola forma:

```ts
type EditionCandidate = {
  source: "openlibrary" | "googlebooks";
  sourceId: string;      // cover id / volume id
  title: string;
  authors: string[];
  coverPreviewUrl: string;  // solo para el selector; nunca se guarda
};
```

La búsqueda corre en el servidor: así las API keys quedan secretas, el cliente ve una forma estable, y más adelante se puede agregar rate limiting en un único lugar.

## Grilla masonry

- **Algoritmo de layout:** "primero la columna más corta", calculado en un componente cliente chico a partir de las proporciones conocidas y el ancho del contenedor. Cada tarjeta se posiciona en absoluto con `transform: translate(x, y)`.
- **El orden del DOM se mantiene cronológico.** Se descartó CSS `columns` porque ordena los elementos de arriba hacia abajo por columna, lo que rompe tanto el orden de lectura como el orden de tabulación del teclado.
- **Movimiento:** cuando cambian los filtros, las tarjetas se mueven con una transición CSS de `transform` (FLIP gratis, porque solo cambia `transform`). Con `prefers-reduced-motion` saltan sin transición.
- **SSR:** el servidor renderiza las tarjetas con su proporción en una grilla CSS simple de respaldo. Después el cliente la convierte en masonry, así que no hay pantalla en blanco antes de la hidratación.
- Revisar el masonry nativo de CSS cuando sea estable en todos los navegadores principales.

## Estructura del proyecto

```
src/
  app/
    (marketing)/page.tsx          # landing pública
    (auth)/sign-in/page.tsx
    (app)/library/page.tsx        # la grilla
    (app)/library/new/page.tsx    # búsqueda + subida
    (app)/library/[bookId]/page.tsx
    api/auth/[...all]/route.ts    # handler de Better Auth
  db/
    schema.ts                     # tablas de Drizzle
    index.ts                      # cliente de la base
  lib/
    auth.ts                       # config de Better Auth + helper getSession
    storage.ts                    # cliente de R2
    covers.ts                     # pipeline de sharp
    search/                       # openlibrary.ts, googlebooks.ts
  features/books/
    actions.ts                    # Server Actions (crear, actualizar, borrar)
    queries.ts                    # lecturas, siempre filtradas por userId
    components/                   # Masonry, BookCard, StatusPill...
drizzle/                          # migraciones SQL generadas
```

La regla para `features/`: el código que sabe de libros vive ahí. `lib/` contiene la infraestructura que no sabe qué es un libro.

## Reglas de seguridad

1. **Toda consulta se filtra por el usuario de la sesión.** `queries.ts` y `actions.ts` leen el `userId` de la sesión, nunca del input. Un id de libro que llega del cliente siempre se verifica con `where id = ? and user_id = ?`.
2. **Validar todo input de Server Actions** en el borde con Zod: largo del título, cantidad de autores, enums, tamaño de archivo.
3. **Nunca se descargan URLs enviadas por el cliente** (ver Pipeline de portadas).
4. **Las subidas se decodifican antes de guardarse**, y el archivo guardado es siempre nuestro propio WebP re-codificado.
5. Los secretos quedan en variables de entorno (`.env.local`, env de Vercel). `.env.example` lista solo los nombres.

## Entorno

```
DATABASE_URL=            # connection string de Postgres en Neon
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=
GOOGLE_BOOKS_API_KEY=    # opcional; sin ella la búsqueda usa solo Open Library
```

## Orden de construcción

1. Scaffold + schema + primera migración *(esta base)*.
2. Auth (Better Auth, página de inicio de sesión, layout `(app)` protegido).
3. Grilla de la biblioteca leyendo de la base (datos de seed).
4. Agregar libro: búsqueda → elegir → pipeline de portadas → guardar.
5. Agregar libro: subida manual como respaldo.
6. Detalle del libro: cambio de estado, editar, borrar.
7. Deploy (Vercel + Neon + R2).

Cada paso es un PR revisable.
