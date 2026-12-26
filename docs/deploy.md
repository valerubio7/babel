# Babel — Deploy en Dokploy

Guía paso a paso para publicar Babel en un Dokploy propio: la app como *Application* construida desde GitHub con el `Dockerfile`, y Postgres como servicio de base de datos de Dokploy. Las decisiones de fondo están en [architecture.md](architecture.md).

> **Dominio:** todavía no hay uno. En toda la guía, `babel.example.com` es un **placeholder: reemplazalo por tu dominio real**. Con el dominio definitivo no cambia nada más que `BETTER_AUTH_URL` y el dominio del paso 5.

## Cómo está armada la imagen

- `Dockerfile` multi-stage sobre `oven/bun:1.4.2-debian` (Debian: los binarios precompilados de sharp son glibc). Instala con `bun install --frozen-lockfile`, compila con `bun run build` y la imagen final solo lleva dependencias de producción.
- **No usa `output: "standalone"`**: el contenedor también necesita `drizzle-orm` y `postgres` para migrar, y la app se prueba con `bun --bun next start`. La imagen pesa ~1,3 GB (casi todo `node_modules` y la imagen base de Bun).
- El build no necesita secretos ni base de datos: usa valores falsos solo dentro de la etapa de build (no llegan a la imagen final).
- Corre como usuario `bun` (no root), con `NODE_ENV=production`, `PORT=3000`, `HOSTNAME=0.0.0.0`, `COVERS_DIR=/data/covers` y `EXPOSE 3000`.
- **Migraciones:** el comando de inicio corre `bun run db:migrate:prod` (`scripts/migrate.ts`, usa `DATABASE_URL`) y recién después `next start`. Antes de migrar valida `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (https en producción), `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: si falta o está mal alguna, o si la migración falla, el contenedor sale con código distinto de 0 y no arranca el servidor, con el motivo en el log. **Que la versión anterior siga sirviendo mientras tanto no es automático**: hace falta el health check y el *Update Config* del paso 3b (ver más abajo).
- **Health check:** la imagen declara un `HEALTHCHECK` que consulta `/sign-in` desde dentro con Bun (no hay `curl` ni `wget` en la imagen).

## 1. Postgres

1. En el proyecto de Dokploy: **Create Service → Database → PostgreSQL**.
2. Nombre `babel-db`, base `babel`, usuario `babel`, contraseña larga y aleatoria (`openssl rand -base64 24`), imagen **`postgres:17`** (ver la nota de abajo sobre Postgres 18).
3. Deploy. **No expongas el puerto externo** (dejá *External Port* vacío): la app llega por la red interna.
4. Copiá la **Internal Connection URL**; es tu `DATABASE_URL`. Tiene la forma `postgres://babel:<contraseña>@<nombre-del-servicio>:5432/babel` (usá el host exacto que muestra Dokploy).

> **Postgres 18 en Dokploy:** la imagen `postgres:18` guarda los datos en `/var/lib/postgresql/<versión>/docker` y espera el volumen montado en `/var/lib/postgresql`. Probado localmente: con un volumen nuevo montado en `/var/lib/postgresql/data` (el punto de montaje clásico) el contenedor **termina con error** ("in 18+, these Docker images are configured to store database data in a format which is compatible with pg_ctlcluster…"). Si tu Dokploy monta el volumen en `/var/lib/postgresql/data`, usá `postgres:17`; con 18 hay que cambiar el *Mount Path* del volumen a `/var/lib/postgresql` (verificalo en tu versión de Dokploy). El `compose.yaml` local ya usa 18 con el montaje correcto.

### Backups de la base

1. **Settings → S3 Destinations → Add**: bucket, región, endpoint y claves de un destino S3 (AWS, Backblaze B2, R2, MinIO…).
2. En el servicio Postgres: pestaña **Backups → Create Backup**: destino S3, base `babel`, prefijo `babel-db/`, programación cron (por ejemplo `0 3 * * *`) y retención.
3. Corré **Run Manual Backup** una vez y comprobá que el archivo aparece en el bucket. Probá una restauración alguna vez (**Restore** en la misma pestaña) en una base descartable.

## 2. La aplicación

1. **Create Service → Application**, nombre `babel`.
2. **Provider → GitHub** (conectá la cuenta/GitHub App de Dokploy): repositorio `valerubio7/babel`, rama `main`.
3. **Build Type → Dockerfile**, *Dockerfile path* `Dockerfile`, *Context path* `.`.
4. No definas ningún *Port* publicado en el host (ver "Traefik" más abajo).

## 3. Variables de entorno

En **Environment** de la aplicación (son de **runtime**; no las pongas como *Build Args*):

```
DATABASE_URL=postgres://babel:<contraseña>@<host-interno-del-paso-1>:5432/babel
BETTER_AUTH_SECRET=<salida de: openssl rand -base64 32>
BETTER_AUTH_URL=https://babel.example.com
GOOGLE_CLIENT_ID=<client id del paso 3c>
GOOGLE_CLIENT_SECRET=<client secret del paso 3c>
COVERS_DIR=/data/covers
```

- `BETTER_AUTH_URL` **debe ser `https://...`** y coincidir con el dominio público exacto (la app rechaza `http` en producción salvo `localhost`). Es la que decide que la cookie de sesión sea `Secure` y el `Origin` que aceptan los formularios.
- Guardá `BETTER_AUTH_SECRET` en un gestor de contraseñas: si se pierde o cambia, se invalidan todas las sesiones.
- `COVERS_DIR=/data/covers` ya es el valor por defecto de la imagen; ponelo igual para que quede explícito.
- `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` son obligatorias (sin ellas el contenedor no arranca): ver el paso 3c.

## 3c. Cliente OAuth de Google ("Continue with Google")

En [Google Cloud Console](https://console.cloud.google.com/):

1. Creá un proyecto (o usá uno existente).
2. **Google Auth Platform → Branding**: nombre de la app, email de soporte y, en *Authorized domains*, tu dominio (`babel.example.com` → `example.com`). **Audience**: *External*. Mientras esté en *Testing* solo entran los *test users* que agregues; para abrirla a todos, *Publish app* (con los scopes `openid`, `email` y `profile` no hace falta verificación de Google).
3. **Clients → Create client**, tipo *Web application*. En **Authorized redirect URIs** poné `<BETTER_AUTH_URL>/api/auth/callback/google` (p. ej. `https://babel.example.com/api/auth/callback/google`; en desarrollo, otro cliente o la misma lista con `http://localhost:3000/api/auth/callback/google`). *Authorized JavaScript origins* no hace falta.
4. Copiá el *Client ID* y el *Client secret* a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` y redeployá. Guardá el secret en el gestor de contraseñas.

Si la redirect URI no coincide exactamente con `BETTER_AUTH_URL` (esquema, dominio, sin `/` final), Google muestra `redirect_uri_mismatch`. Una persona que ya tiene cuenta con email y contraseña no puede entrar con Google con ese mismo email: vuelve a `/sign-in` con "This email already has a Babel account. Sign in with your password." (ver `docs/architecture.md`, Reglas de seguridad).

## 3b. Health check y despliegue sin corte (Swarm)

Dokploy despliega con Docker Swarm. La versión anterior solo sigue en marcha si la nueva falla *antes* de reemplazarla, y eso exige estas dos cosas (**verificá los nombres en tu versión de Dokploy**: Application → **Advanced → Cluster Settings / Swarm Settings**):

- **Health Check:** la imagen ya trae uno (`HEALTHCHECK` en el `Dockerfile`), que Swarm usa si no lo pisás. Si querés cargarlo a mano en Dokploy:
  ```json
  {"Test":["CMD","bun","-e","fetch('http://127.0.0.1:3000/sign-in').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"],"Interval":15000000000,"Timeout":5000000000,"StartPeriod":300000000000,"Retries":3}
  ```
- **Update Config:**
  ```json
  {"Parallelism":1,"Order":"start-first","FailureAction":"rollback","Delay":10000000000}
  ```
  Con `start-first` el contenedor nuevo arranca (y migra) mientras el viejo sigue sirviendo; si el nuevo no queda *healthy* o sale con error, `FailureAction: rollback` vuelve al anterior. Sin esta configuración, un deploy fallido deja la aplicación caída hasta que arregles el problema o hagas rollback a mano.

Consecuencia de `start-first`: durante unos segundos conviven dos versiones sobre la misma base y el mismo volumen. Es seguro porque las portadas nunca se reescriben y las migraciones deben ser compatibles hacia atrás (ver Rollback).

## 4. Volumen de portadas

En **Advanced → Volumes / Mounts → Add Volume Mount**: tipo **Volume**, nombre `babel-covers`, **Mount Path** `/data/covers`. Sin esto, cada redeploy borra las portadas. La carpeta ya pertenece al usuario `bun` (uid 1000) en la imagen; un volumen con nombre nuevo hereda ese dueño. Si usás un *bind mount* a una carpeta del servidor, hacé `chown 1000:1000` sobre ella.

## 5. Dominio y HTTPS

En **Domains → Add Domain**: host `babel.example.com` (**tu dominio real**), **Path** `/`, **Container Port `3000`**, **HTTPS activado**, certificate **Let's Encrypt**. El DNS (registro A hacia la IP del servidor) tiene que estar propagado antes de pedir el certificado. Después poné el mismo dominio en `BETTER_AUTH_URL` y redeployá.

## 6. Traefik (obligatorio antes de abrir al público)

Dokploy usa Traefik. Dos cosas de [architecture.md](architecture.md) ("Chequeo de deploy") dependen de él.

**Cabeceras del proxy.** La app lee la IP del cliente de `x-real-ip` (o de `cf-connecting-ip` con `CLIENT_IP_HEADER`, ver "Publicar con Cloudflare Tunnel"), que Traefik fija él mismo y pisa si el cliente la manda, siempre que **no** confíe en cabeceras `X-Forwarded-*` externas:

- No actives `forwardedHeaders.insecure` ni `forwardedHeaders.trustedIPs` en los entrypoints de Traefik (el default de Dokploy no los activa; revisalo en **Settings → Traefik → Static config / Edit traefik.yml** de tu versión).
- No publiques el puerto 3000 del contenedor en el host: si se puede llegar a la app sin pasar por Traefik, cualquiera elige su `x-real-ip` y el rate limit no sirve.

**Límite de cuerpo.** Next lee hasta 6 MB de cada request al proxy antes de poder rechazarla (regla 10). Para `/sign-in` y `/sign-up` el tope de verdad (~64 KB) va en Traefik, con un middleware `buffering` en un router propio solo para esas dos rutas.

Dokploy (versiones recientes) permite editar la configuración dinámica de Traefik por aplicación en **Advanced → Traefik / Labels**, o como archivo en **Settings → Traefik → File System → `dynamic/`**. Un ejemplo de archivo dinámico (por ejemplo `dynamic/babel-limits.yml`), **adaptá los nombres de router/servicio/entrypoint a los que muestre tu Dokploy**:

```yaml
http:
  middlewares:
    babel-auth-limit:
      buffering:
        maxRequestBodyBytes: 65536
  routers:
    babel-auth-limit:
      rule: "Host(`babel.example.com`) && (PathPrefix(`/sign-in`) || PathPrefix(`/sign-up`))"
      entryPoints: [websecure]
      priority: 100                     # mayor que el router que Dokploy crea para la app
      middlewares: [babel-auth-limit]
      service: <servicio-de-la-app>     # mirá el nombre real en el router que genera Dokploy
      tls:
        certResolver: letsencrypt
```

Notas honestas: los nombres (`websecure`, `letsencrypt`, el nombre del servicio) son los del Dokploy por defecto pero **verificalos en tu versión**; no pude probar Traefik desde este entorno. Sobre los POST anónimos a `/library/*` (se leen hasta 6 MB antes de pasar a `/sign-in`): si preocupa, repetí el patrón con `maxRequestBodyBytes: 6291456` en un router con la regla ``PathPrefix(`/library`)`` o exigí la cookie de sesión con `HeaderRegexp` sobre `Cookie`. Para empezar es aceptable dejarlo así.

## Publicar con Cloudflare Tunnel (servidor sin puertos abiertos)

Para un servidor en casa sin puertos públicos: `visitante → Cloudflare → cloudflared (en tu servidor) → Traefik de Dokploy → app`. **Nada de esto está probado contra un Cloudflare/Dokploy reales**; verificá cada paso en tu versión.

1. **DNS:** en Cloudflare creá una cuenta (plan gratuito) y agregá `babelexlibris.site`. En Hostinger cambiá los *nameservers* del dominio por los dos que te indique Cloudflare y esperá a que lo marque activo.
2. **Túnel:** en Cloudflare Zero Trust → **Networks → Tunnels → Create a tunnel** (tipo *Cloudflared*). Copiá el *token*.
3. **Conector en el servidor:** `docker run -d --name cloudflared --restart unless-stopped --network dokploy-network cloudflare/cloudflared:latest tunnel --no-autoupdate run --token <TOKEN>`. Ponerlo en la red de Dokploy (`dokploy-network`, verificá el nombre con `docker network ls`) le deja llegar a Traefik por nombre. También podés crearlo como aplicación Docker en Dokploy con esa misma imagen y comando, y el token como variable.
4. **Public hostname** del túnel: `babelexlibris.site` → servicio `http://<host de Traefik>:80`. El host depende de la red del conector (por ejemplo `dokploy-traefik` si comparte `dokploy-network`, o la IP del servidor en la LAN si usa red del host); **verificá la dirección desde el contenedor del conector**.
5. **Dokploy → Domains → Add Domain:** host `babelexlibris.site`, Path `/`, **Container Port `3000`**, **HTTPS desactivado** (el TLS termina en Cloudflare; el tramo cloudflared→Traefik es http dentro de tu red).
6. **Variables de la app:** `CLIENT_IP_HEADER=cf-connecting-ip` y `BETTER_AUTH_URL=https://babelexlibris.site`, y redeploy. Detrás del túnel `x-real-ip` es la dirección de cloudflared y todos los visitantes compartirían un único contador de rate limit; Cloudflare manda la IP real en `cf-connecting-ip` y pisa la que mande el cliente. Cualquier otro valor de `CLIENT_IP_HEADER` impide arrancar.
7. **Modo SSL de Cloudflare:** "Full"/"Full (strict)" **no hace falta**: no hay origen https al que Cloudflare se conecte, el túnel es una conexión saliente cifrada de cloudflared a Cloudflare. El visitante ve el certificado de Cloudflare (cualquier modo SSL sirve, no afecta al túnel).
8. **Router:** no abras ningún puerto (ni 80 ni 443), y si ya tenías reenvíos hacia este servidor de un deploy anterior, borralos. La sección 5 (HTTPS con Let's Encrypt y registro A) no aplica. Comprobalo desde fuera de tu red (por ejemplo el celular con datos móviles): `curl -m 5 http://<tu IP pública>/sign-in` tiene que fallar por timeout; si responde, cualquiera de internet puede llegar a Traefik sin Cloudflare y elegir su `cf-connecting-ip`.

**Chequeos con el túnel** (reemplazan al 4 de la sección 8; los demás valen igual con `D=babelexlibris.site`): desde **fuera** de tu red mandá `curl -s -H 'CF-Connecting-IP: 1.2.3.4' -H 'X-Real-Ip: 5.6.7.8' https://babelexlibris.site/api/auth/get-session` y comprobá en `select key from rate_limit;` que aparece tu IP pública real y **ni** `1.2.3.4|` **ni** `5.6.7.8|`.

**Advertencia de LAN:** quien llegue a Traefik directamente desde tu red doméstica (sin pasar por Cloudflare) puede elegir su `cf-connecting-ip` y saltarse el rate limit. No expongas el puerto de Traefik más allá de la LAN (ni lo reenvíes en el router).

## 7. Backups de las portadas

La base y el volumen son dos copias distintas; hay que respaldar las dos.

- **Si tu Dokploy tiene Volume Backups** (pestaña *Volume Backups* de la aplicación en versiones recientes; verificá que exista en la tuya): creá uno sobre `babel-covers` con el mismo destino S3 y una programación diaria.
- **Si no**, un cron en el servidor (Docker guarda el volumen con nombre en `/var/lib/docker/volumes/<proyecto>_babel-covers/_data`; confirmá el nombre real con `docker volume ls`):

  ```bash
  # /etc/cron.d/babel-covers — todos los días a las 03:30, copia incremental (solo agrega y actualiza)
  30 3 * * * root rsync -a /var/lib/docker/volumes/<nombre-real-del-volumen>/_data/ /srv/backups/babel-covers/
  ```

  Después sincronizá `/srv/backups/babel-covers/` a otro lugar (otro servidor, `rclone sync` al mismo bucket S3). Un backup en el mismo disco no protege contra la pérdida del servidor.
- Los archivos de portada nunca se reescriben, así que una copia incremental alcanza. Restaurar es copiar la carpeta de vuelta al volumen (con dueño `1000:1000`).
- Hacé los dos backups **sin parar la app**: base y portadas pueden quedar con segundos de diferencia; una portada huérfana o un libro cuya portada falta en el backup son el peor caso.

## 8. Primer deploy y chequeos

Pulsá **Deploy** y mirá el log: tiene que aparecer `Migrations applied.` y `Ready`. Si falta una variable de auth o la migración falla, el contenedor termina con error y el log dice por qué (con el health check y el *Update Config* del paso 3b, Swarm vuelve a la versión anterior; sin ellos, la aplicación queda caída).

Con el dominio real en `D=babel.example.com`:

1. **Página:** `curl -s -o /dev/null -w '%{http_code}\n' https://$D/sign-in` → `200`, con certificado válido.
2. **Registro y portada:** creá una cuenta en `https://$D/sign-up`, agregá un libro a mano con una imagen (`/library/new?manual=1`) y comprobá que la portada se ve en `/library`.
3. **El volumen persiste:** hacé **Redeploy** y recargá `/library`: la portada sigue ahí y el log vuelve a decir `Migrations applied.` sin cambios.
4. **`X-Real-Ip` falsificado:**
   ```bash
   curl -s -H 'X-Real-Ip: 1.2.3.4' https://$D/api/auth/get-session
   ```
   En la base (`psql` desde la terminal del servicio Postgres: `select key from rate_limit;`) tiene que aparecer tu IP real y **no** `1.2.3.4|/get-session`. Si aparece una clave `no-trusted-ip|<ruta>`, o el log de la app muestra `No x-real-ip header on a sign-in/sign-up request` (formularios) o `Sign-in or sign-up throttled (429) on the shared counter` (formularios, en cada intento frenado) o `Rate limiting could not determine a client IP` (Better Auth), hay tráfico llegando sin `x-real-ip`, o sea sin pasar por Traefik: corregilo antes de abrir al público.
5. **Límite de cuerpo:**
   ```bash
   head -c 1048576 /dev/zero > /tmp/1mb.bin
   curl -s -o /dev/null -w '%{http_code}\n' -X POST --data-binary @/tmp/1mb.bin https://$D/sign-in
   ```
   → `413` (idealmente desde Traefik: sin la advertencia de `proxyClientMaxBodySize` en el log de la app). Después comprobá que iniciar sesión y subir una portada de 5 MB en `/library/new` siguen funcionando.
6. **Cookie `Secure`:** en las herramientas del navegador, la cookie `__Secure-better-auth.session_token` (el prefijo `__Secure-` lo pone Better Auth bajo https) tiene `Secure`, `HttpOnly` y `SameSite=Lax`.

## Rollback

- **App:** en **Deployments → Rollback Settings** de la aplicación activá los rollbacks; según la documentación de Dokploy necesitan un **Docker registry** configurado (Settings → Registry) para guardar las imágenes de cada deploy (verificalo en tu versión). Sin registry, el rollback es `git revert` en `main` y redeploy.
- **Migraciones:** son solo hacia adelante. Un rollback de la app no deshace el esquema; por eso cada migración tiene que ser compatible con la versión anterior del código (agregar, no borrar ni renombrar de golpe). Si una migración salió mal, restaurá el último backup de la base (paso 1).
- **Portadas:** nunca se reescriben, así que volver a una versión anterior no las toca.

## Pendiente de confirmar en tu Dokploy

Los nombres exactos de menús (Swarm Settings, Volume Backups, Rollback Settings, Traefik file system) cambian entre versiones; el YAML de Traefik y la ruta del volumen en el host están sin probar contra un Dokploy real. Lo que sí está probado: la imagen, las migraciones al arrancar, el volumen de portadas y que un reinicio conserva las portadas (con Postgres local, ver el PR).
