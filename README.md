# Citas

Aplicación web de gestión de citas personales. Permite crear, editar y
eliminar citas con nombre, fecha, hora, lugar y archivo adjunto opcional
(imagen o PDF) que se almacena en **Cloudflare R2** (almacenamiento
S3-compatible). Incluye autenticación por login (sin registro público),
un sistema de recordatorios por correo electrónico que se ejecuta una
vez al día y un **conversor de audio a MP3** que usa FFmpeg para
transformar cualquier formato (WAV, M4A, OGG, FLAC, AAC, OPUS, etc.) en
MP3 descargable sin persistir el archivo.

Diseñada con **Next.js 16 (App Router)**, **Prisma 7** sobre **PostgreSQL**,
y un frontend en **React 19** con tema oscuro. Sigue una arquitectura
limpia (Repository / Service / Server Action) y patrones de Atomic
Design en los componentes.

---

## Tabla de contenidos

- [Stack técnico](#stack-técnico)
- [Prerrequisitos](#prerrequisitos)
- [Gestor de paquetes](#gestor-de-paquetes)
- [Instalación](#instalación)
- [Configuración de entorno](#configuración-de-entorno)
- [Base de datos y seed](#base-de-datos-y-seed)
- [Desarrollo](#desarrollo)
- [Build y producción](#build-y-producción)
- [Despliegue en Vercel](#despliegue-en-vercel)
- [Recordatorio diario por correo](#recordatorio-diario-por-correo)
- [Almacenamiento de archivos (Cloudflare R2)](#almacenamiento-de-archivos-cloudflare-r2)
- [Conversor de audio a MP3](#conversor-de-audio-a-mp3)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Arquitectura](#arquitectura)
- [Comandos útiles](#comandos-útiles)
- [Seguridad](#seguridad)
- [Solución de problemas](#solución-de-problemas)

---

## Stack técnico

| Capa | Tecnología |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack) |
| UI | [React 19](https://react.dev), [Tailwind CSS v4](https://tailwindcss.com) |
| Lenguaje | [TypeScript 5](https://www.typescriptlang.org) (strict) |
| ORM | [Prisma 7](https://www.prisma.io) con `@prisma/adapter-pg` |
| Base de datos | PostgreSQL 14+ |
| Autenticación | JWT firmado con [`jose`](https://github.com/panva/jose), contraseñas hasheadas con [`bcryptjs`](https://github.com/dcodeIO/bcrypt.js) |
| Validación | [Zod 4](https://zod.dev) |
| Almacenamiento de archivos | [Cloudflare R2](https://developers.cloudflare.com/r2/) (S3-compatible, AWS SDK v3) |
| Conversión de audio | [FFmpeg](https://ffmpeg.org) estático vía [`ffmpeg-static`](https://github.com/eugeneware/ffmpeg-static) + [`fluent-ffmpeg`](https://github.com/fluent-ffmpeg/fluent-ffmpeg) (libmp3lame) |
| Correo transaccional | [Nodemailer](https://nodemailer.com) con SMTP de Gmail |
| Scheduler | [Vercel Cron](https://vercel.com/docs/cron-jobs) |
| Proxy / Middleware | `proxy.ts` (Next 16) ejecutando en Edge Runtime |

---

## Prerrequisitos

Antes de empezar necesitás:

- **Node.js 20.9+** (requerido por Next.js 16)
- **pnpm 10+** (gestor de paquetes recomendado; ver abajo)
- **PostgreSQL 14+** corriendo localmente o accesible por red
- Una **cuenta de Cloudflare** con R2 habilitado (para subir los
  adjuntos de las citas)
- (Opcional, para el recordatorio por correo) Una **cuenta de Gmail**
  con 2FA activado para poder generar *App Passwords*
- (Opcional, para producción) Una **cuenta de Vercel**

> El binario de FFmpeg lo instala automáticamente `pnpm install`
> mediante el hook `postinstall` (`scripts/setup-ffmpeg-binary.mjs`),
> que copia el ejecutable estático desde `ffmpeg-static` a una ruta
> estable del repo. No necesitás instalar FFmpeg en el sistema.

Verificá tu entorno:

```bash
node --version    # >= v20.9
pnpm --version    # >= 10
psql --version    # >= 14
```

---

## Gestor de paquetes

Este proyecto usa **[pnpm](https://pnpm.io)**. El archivo
`pnpm-lock.yaml` está commiteado y `package.json` declara
`"packageManager": "pnpm@..."` para que Corepack lo respete
automáticamente.

No uses `npm install` ni `yarn install`: cambian el lockfile y rompen la
reproducibilidad del build. Si todavía no tenés pnpm:

```bash
# Opción A — vía Corepack (recomendado, viene con Node 20+)
corepack enable
corepack prepare pnpm@latest --activate

# Opción B — instalador standalone
npm install -g pnpm
```

---

## Instalación

### 1. Clonar el repositorio

```bash
git clone <url-del-repo>
cd documents
```

### 2. Instalar dependencias

```bash
pnpm install
```

### 3. Configurar las variables de entorno

Copiá el archivo de ejemplo y editá los valores (ver [Configuración de
entorno](#configuración-de-entorno) para el detalle de cada variable):

```bash
cp .env.example .env
```

### 4. Levantar la base de datos

Asegurate de que tu PostgreSQL esté corriendo y de que la base exista:

```bash
# Si usás Docker:
docker run --name citas-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=citas -p 5432:5432 -d postgres:16

# O usá una instancia remota (Supabase, Neon, RDS, etc.) y copiá la
# connection string a DATABASE_URL en tu .env.
```

### 5. Aplicar migraciones y sembrar usuarios

```bash
pnpm prisma migrate dev
pnpm prisma db seed
```

El seed crea los usuarios iniciales — **no hay registro público**, las
cuentas se aprovisionan únicamente por este mecanismo. Ver [Base de
datos y seed](#base-de-datos-y-seed).

### 6. Iniciar el servidor de desarrollo

```bash
pnpm dev
```

Abrí [http://localhost:3000](http://localhost:3000) en el navegador. El
proxy te redirige automáticamente a `/login`.

---

## Configuración de entorno

Todas las variables viven en `.env` (local) y en el panel de
**Environment Variables** del proyecto en Vercel (producción). El
archivo `.env` está en `.gitignore`; el archivo `.env.example` está
commiteado y lista **todas** las variables necesarias con valores de
ejemplo — **nunca commitees valores reales**.

> **Generá los secretos con este formato:** `openssl rand -base64 48`
> da 64 caracteres base64, suficiente para JWT y para el `CRON_SECRET`.

### Variables requeridas

| Variable | Descripción | Cómo obtenerla |
| --- | --- | --- |
| `DATABASE_URL` | URL de conexión a PostgreSQL (`postgresql://user:pass@host:port/db`) | Tu proveedor de Postgres |
| `AUTH_SECRET` | Secreto para firmar los JWT de sesión (mín. 32 chars) | `openssl rand -base64 48` |
| `CRON_SECRET` | Token Bearer que protege la ruta del recordatorio diario | `openssl rand -base64 32` |
| `GMAIL_USER` | Cuenta de Gmail que envía los recordatorios | Una dirección de Gmail |
| `GMAIL_APP_PASSWORD` | App Password de 16 caracteres (no la contraseña normal) | [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) (requiere 2FA) |
| `CLOUDFLARE_R2_ACCOUNT_ID` | Account ID de Cloudflare (usado para armar el endpoint S3 de R2) | Dashboard de Cloudflare → **R2 → Overview** |
| `CLOUDFLARE_R2_ACCESS_KEY_ID` | Access Key de un API token con permisos `Object Read & Write` sobre el bucket | **R2 → Manage R2 API Tokens → Create API token** |
| `CLOUDFLARE_R2_SECRET_ACCESS_KEY` | Secret Access Key asociada al token anterior | Se muestra una sola vez al crear el token |
| `CLOUDFLARE_R2_BUCKET_NAME` | Nombre del bucket donde se suben los adjuntos de las citas | **R2 → Create bucket** |

### Variables opcionales

| Variable | Default | Descripción |
| --- | --- | --- |
| `EMAIL_TO` | `example@gmail.com` | Destinataria del recordatorio. Si coincide con un usuario registrado, sólo se incluyen sus citas. |
| `EMAIL_FROM` | `GMAIL_USER` | Dirección "From" visible (ej. `Citas <tu@gmail.com>`) |
| `SMTP_HOST` | `smtp.gmail.com` | Cambialo si usás otro proveedor |
| `SMTP_PORT` | `465` | Puerto SMTP |
| `SMTP_SECURE` | `true` | Usar TLS |
| `CLOUDFLARE_R2_ENDPOINT` | `https://<accountId>.r2.cloudflarestorage.com` | Endpoint S3 personalizado. Sólo si usás un proxy S3-compatible o un endpoint propio. |
| `CLOUDFLARE_R2_PUBLIC_BASE_URL` | _(vacío)_ | Base URL pública del bucket (ej. `https://pub-xxx.r2.dev` o tu dominio custom). Si está vacía, se generan URLs firmadas válidas por 7 días on-demand. |

### Configurar Cloudflare R2 (paso a paso)

1. **Crear el bucket**: en el dashboard de Cloudflare → **R2 → Create
   bucket**. Asignale un nombre único (ej. `citas-attachments`) y la
   región por defecto.
2. **Crear un API token**: **R2 → Manage R2 API Tokens → Create API
   token**. Dale permisos de **Object Read & Write** scopeado al bucket
   que acabás de crear. Guardá los valores de `Access Key ID` y
   `Secret Access Key` — el secret se muestra **una sola vez**.
3. **Copiar el Account ID**: en **R2 → Overview** aparece el
   `Account ID`; ese valor va en `CLOUDFLARE_R2_ACCOUNT_ID`.
4. **Cargar las variables** en tu `.env`:

   ```bash
   CLOUDFLARE_R2_ACCOUNT_ID=<account-id>
   CLOUDFLARE_R2_ACCESS_KEY_ID=<access-key-id>
   CLOUDFLARE_R2_SECRET_ACCESS_KEY=<secret-access-key>
   CLOUDFLARE_R2_BUCKET_NAME=citas-attachments
   ```

5. **(Opcional) Exponer el bucket públicamente**: si querés que los
   adjuntos tengan URLs permanentes sin firma, activá el acceso público
   del bucket desde el dashboard y copiá la URL base que aparece
   (`https://pub-xxx.r2.dev`) en `CLOUDFLARE_R2_PUBLIC_BASE_URL`. Si
   preferís mantener el bucket privado, dejá esa variable vacía y la
   app generará URLs firmadas válidas por 7 días cada vez que necesite
   mostrar el archivo.

> **Sobre los permisos del token**: para que la app pueda listar,
> subir y borrar objetos, el token debe tener **Object Read & Write**
> sobre el bucket. Read-only no alcanza (las subidas fallarían).

> **Nota:** Gmail rechaza el envío de mail si la cuenta no tiene 2FA
> activado y se intenta usar la contraseña normal. Por eso
> `GMAIL_APP_PASSWORD` es **obligatorio** y **distinto** de la
> contraseña de la cuenta.

---

## Base de datos y seed

### Comandos principales

```bash
# Crear una nueva migración a partir de cambios en prisma/schema.prisma
pnpm prisma migrate dev --name <nombre-descriptivo>

# Aplicar migraciones pendientes en producción
pnpm prisma migrate deploy

# Regenerar el cliente de Prisma (después de tocar el schema)
pnpm prisma generate

# Cargar datos iniciales (idempotente)
pnpm prisma db seed
```

### Seed de usuarios

El seed vive en [`prisma/seed.ts`](./prisma/seed.ts) y crea cuentas de
ejemplo con contraseñas temporales. **Cambialas antes de cualquier
despliegue** o reemplazá el seed por uno que cree únicamente el usuario
administrador inicial con un password que vos elijas.

Los usuarios de ejemplo son únicamente para desarrollo local. **No los
uses en producción.**

---

## Desarrollo

```bash
pnpm dev          # Inicia Next.js + Turbopack en :3000
pnpm lint         # Corre ESLint
pnpm tsc --noEmit # Type-check sin emitir archivos
```

Durante el desarrollo:

- El servidor se reinicia automáticamente al guardar archivos
- Las Server Actions se recompilan on-demand (Turbopack)
- Los errores se muestran en la consola del servidor y en el overlay
  del navegador

### Probar el endpoint del cron manualmente

```bash
# Obtené el token del .env
export CRON_SECRET=$(grep '^CRON_SECRET=' .env | cut -d'=' -f2-)

# Disparalo a mano
curl -H "Authorization: Bearer $CRON_SECRET" \
     http://localhost:3000/api/cron/daily-reminders | jq
```

La respuesta es un JSON con el detalle de la corrida:

```json
{
  "ok": true,
  "recipient": "example@gmail.com",
  "recipientUserId": "cmsth0zub...",
  "matchedCitas": 2,
  "matchedToday": 1,
  "matchedTomorrow": 1,
  "sent": true,
  "messageId": "<abc...@gmail.com>",
  "elapsedMs": 412
}
```

---

## Build y producción

```bash
pnpm build        # Compila para producción
pnpm start        # Sirve el build en :3000
```

El build genera:

- Páginas estáticas y dinámicas según corresponda
- Edge bundle para el proxy
- Service worker / manifest para PWA (si aplica)

El proyecto incluye un script de smoke test del pipeline de
recordatorios: `pnpm tsx scripts/test-reminder.ts`. Crea 2 citas de
prueba (hoy y mañana), valida el lookup, renderiza el email, y limpia
al final. Útil antes de un deploy para confirmar que el formato y la
query están bien.

---

## Despliegue en Vercel

1. Hacé push de la rama a GitHub/GitLab/Bitbucket
2. Importá el repositorio en [vercel.com/new](https://vercel.com/new)
3. Vercel detecta Next.js automáticamente y configura el build
4. En **Project Settings → Environment Variables**, cargá las mismas
   variables del `.env` (ver [Configuración de entorno](#configuración-de-entorno))
5. Deploy

### Cron job diario

[`vercel.json`](./vercel.json) declara el cron que se ejecuta una vez al
día. En el plan gratuito (Hobby) de Vercel el cron se ejecuta como
mínimo una vez al día.

```
crons:
  - path: /api/cron/daily-reminders
    schedule: 0 13 * * *       # 1pm UTC = 8am Colombia (UTC-5)
```

Vercel inyecta automáticamente el header
`Authorization: Bearer ${CRON_SECRET}` al disparar la URL, así que el
endpoint lo valida contra `process.env.CRON_SECRET`.

Para ver la próxima ejecución y el historial: **Project → Settings →
Cron Jobs**.

---

## Recordatorio diario por correo

El flujo completo:

1. Vercel cron dispara `GET /api/cron/daily-reminders` a las 8am hora
   de Colombia todos los días
2. El endpoint valida el Bearer token contra `CRON_SECRET` (401 si
   falla)
3. El service `citaReminderService` busca citas con `fecha` en el rango
   `[hoy 00:00 UTC, día-siguiente-al-de-mañana 00:00 UTC)`
4. Si el `EMAIL_TO` coincide con un usuario registrado, filtra a sus
   citas; si no, envía todas
5. Si hay ≥ 1 cita, renderiza el email (HTML dark + texto plano) y lo
   envía por SMTP usando Nodemailer + Gmail
6. Si no hay citas, responde 200 con `matchedCitas: 0, sent: false`
   (no se manda mail)

El email ordena las citas con **HOY primero, MAÑANA después**, y dentro
de cada grupo por hora. Cada cita muestra nombre, fecha, hora, lugar y
link al archivo adjunto en Cloudflare R2 (si tiene).

> **Nota sobre la zona horaria:** el `fecha` de cada cita se guarda
> como `YYYY-MM-DDT00:00:00Z` (UTC midnight). El "hoy" del cron
> también es UTC. Para el huso de Colombia (UTC-5), las citas
> cargadas con fecha local se matchean correctamente porque ambas
> puntas están en UTC.

---

## Almacenamiento de archivos (Cloudflare R2)

Los adjuntos de las citas (imágenes y PDFs) se guardan en
**[Cloudflare R2](https://developers.cloudflare.com/r2/)**, un
almacenamiento S3-compatible sin costos de egress.

### Flujo

```
AppointmentForm (organism)
       │ multipart upload
       ▼
Server Action (actions/citas.ts)
       │ valida input + payload
       ▼
citaService (services/citas.ts)
       │ reglas de negocio + ownership
       ▼
cloudflareR2 (services/cloudflare-r2.ts)
       │ traduce excepciones infra → dominio
       ▼
cloudflareR2Service (lib/cloudflare-r2/service.ts)
       │ cliente S3 (region "auto") + AWS SDK v3
       ▼
Cloudflare R2 (S3 endpoint)
```

### Organización en el bucket

Cada usuario tiene su propia "carpeta" lógica dentro del bucket,
construida a partir de su email saneado. La estructura final de los
object keys es:

```
<email-sanitizado>/<timestamp>-<uuid>-<nombre-base>.<ext>
```

Esto facilita auditar quién subió qué y aplicar políticas de bucket
(R2 Object Storage → Bucket → Settings → Public Access / Object
Lifecycle) para, por ejemplo, expirar adjuntos viejos.

### URLs de descarga

- Si `CLOUDFLARE_R2_PUBLIC_BASE_URL` está definida, los adjuntos se
  sirven como URLs públicas permanentes (`https://pub-xxx.r2.dev/...`).
- Si está vacía, la app genera **URLs firmadas válidas por 7 días** on
  demand usando `getSignedUrl` del AWS SDK. Esta es la opción por
  defecto y la recomendada si el bucket es privado.

### Variables requeridas

Ver [Variables requeridas](#variables-requeridas) y [Configurar
Cloudflare R2 (paso a paso)](#configurar-cloudflare-r2-paso-a-paso)
más arriba. Resumen:

| Variable | Obligatoria |
| --- | --- |
| `CLOUDFLARE_R2_ACCOUNT_ID` | Sí |
| `CLOUDFLARE_R2_ACCESS_KEY_ID` | Sí |
| `CLOUDFLARE_R2_SECRET_ACCESS_KEY` | Sí |
| `CLOUDFLARE_R2_BUCKET_NAME` | Sí |
| `CLOUDFLARE_R2_ENDPOINT` | No (default al endpoint R2 oficial) |
| `CLOUDFLARE_R2_PUBLIC_BASE_URL` | No (default = URLs firmadas) |

> Si las variables de R2 faltan, el intento de subir un archivo falla
> con `Missing environment variable: CLOUDFLARE_R2_*` propagado
> desde `lib/cloudflare-r2/service.ts`. La cita **no se crea** en la
> base — el error se muestra en el formulario.

---

## Conversor de audio a MP3

La app incluye un conversor server-side que toma cualquier formato de
audio soportado por FFmpeg (WAV, M4A, OGG, FLAC, AAC, OPUS, WMA,
AIFF, etc.) y devuelve un MP3 descargable. **No persiste el archivo
en ningún storage** — la conversión es enteramente en memoria.

### Flujo

```
AudioConverterForm (client component)
       │ POST /api/convert-audio (multipart)
       ▼
Route Handler (app/api/convert-audio/route.ts)
       │ auth (getCurrentSession) + validación
       ▼
audioConverterService (services/audio-converter.ts)
       │ invoca FFmpeg via libmp3lame
       ▼
FFmpeg estático (lib/ffmpeg.ts)
       │ stdin: Buffer → stdout: chunks
       ▼
NextResponse (audio/mpeg + Content-Disposition: attachment)
       │
       ▼
Browser dispara la descarga
```

### Acceso

La pantalla está en `/convertir` (visible en el header para usuarios
con rol `admin` o `editor`). El endpoint
`POST /api/convert-audio`:

- Requiere sesión válida (valida la cookie JWT manualmente, ya que
  `/api/*` está excluido del proxy Edge).
- Acepta `multipart/form-data` con campos `file` (el audio) y
  `bitrate` (opcional: `64`, `96`, `128`, `192`, `256` o `320` kbps;
  default `192`).
- Devuelve el MP3 con `Content-Type: audio/mpeg` y
  `Content-Disposition: attachment; filename="..."` para que el
  navegador lo baje directo.
- Límite de **25 MB** por archivo (configurable en el route handler).
- Timeout de **60 s** (`maxDuration`) — ajustable según el plan de
  Vercel.

### Binario de FFmpeg

`pnpm install` ejecuta `scripts/setup-ffmpeg-binary.mjs` (hook
`postinstall`) que copia el ejecutable desde
`node_modules/ffmpeg-static/ffmpeg` a `.bin/ffmpeg`, una ruta estable
que:

1. Es la primera candidata en `lib/ffmpeg.ts` (`resolveFfmpegBinary`).
2. Se incluye en el deploy de Vercel sin depender del path de
   `node_modules` (que pnpm-hoist puede mover).
3. Se vuelve a copiar en `prebuild` antes de cada build.

Si el binario no se encuentra en runtime, el error lo indica
explícitamente con todas las rutas probadas.

### Variables de entorno

El conversor **no necesita ninguna variable de entorno** — todo el
trabajo ocurre en memoria con el binario estático de FFmpeg. Las
variables de R2/Gmail siguen siendo obligatorias para las citas y
recordatorios, pero no afectan a esta funcionalidad.

---

## Estructura del proyecto

```
.
├── app/                              # Rutas (App Router)
│   ├── api/cron/daily-reminders/     # Endpoint del cron
│   ├── api/convert-audio/            # POST /api/convert-audio → MP3
│   ├── citas/                        # CRUD de citas
│   │   ├── [id]/page.tsx             # Editar
│   │   ├── nueva/page.tsx            # Crear
│   │   └── page.tsx                  # Listar
│   ├── convertir/                    # UI del conversor de audio
│   │   └── page.tsx
│   ├── dashboard/                    # Dashboard post-login
│   ├── admin/usuarios/               # ABM de usuarios (solo admin)
│   ├── login/page.tsx                # Login
│   ├── error.tsx                     # Error boundary global
│   ├── layout.tsx                    # Root layout
│   ├── not-found.tsx
│   └── page.tsx                      # Redirect a /dashboard
│
├── actions/                          # Server Actions
│   ├── auth.ts                       # loginAction, logoutAction
│   ├── citas.ts                      # CRUD + listCitasAction
│   └── users.ts                      # CRUD de usuarios
│
├── components/                       # Atomic Design
│   ├── atoms/                        # Button, Input, Label, Badge, …
│   ├── molecules/                    # FormField, FileUpload, AudioDropzone,
│   │                                 # DateFilter, LoadMoreButton, …
│   ├── organisms/                    # AppointmentForm, CitasExplorer,
│   │                                 # AudioConverterForm, …
│   └── templates/                    # PageLayout
│
├── lib/                              # Infraestructura
│   ├── auth/                         # Sesión, password, config
│   ├── cloudflare-r2/service.ts      # Cliente S3 → Cloudflare R2
│   ├── email/                        # Templates, transporter, config
│   ├── ffmpeg.ts                     # Singleton del binario FFmpeg
│   ├── prisma.ts                     # Singleton del cliente Prisma
│   ├── cn.ts                         # className combiner
│   ├── constants.ts                  # Tags de cache, límites
│   ├── date.ts                       # Formatters es-CO
│   └── validation/                   # Schemas Zod
│
├── repositories/                     # Acceso a datos
│   ├── citas.ts
│   └── users.ts
│
├── services/                         # Lógica de negocio
│   ├── auth.ts                       # verifyCredentials
│   ├── citas.ts                      # CRUD + paginación + filtros
│   ├── cloudflare-r2.ts              # Wrapper tipado del storage R2
│   ├── audio-converter.ts            # Conversión FFmpeg → MP3
│   ├── users.ts                      # CRUD de usuarios
│   └── notifications/                # Recordatorios por mail
│
├── types/                            # DTOs y tipos compartidos
│
├── prisma/
│   ├── schema.prisma                 # Modelos + migraciones
│   ├── migrations/                   # Migraciones generadas
│   └── seed.ts                       # Script de seed
│
├── scripts/                          # Utilidades de dev
│   ├── setup-ffmpeg-binary.mjs       # Copia ffmpeg a .bin/ (postinstall)
│   ├── test-session.ts               # Genera un JWT para tests con curl
│   ├── test-delete.ts                # Smoke test de la acción de delete
│   ├── test-reminder.ts              # Smoke test del cron
│   ├── test-audio-converter.ts       # Smoke test del conversor
│   └── test-users.ts                 # Smoke test de users
│
├── prisma.config.ts                  # Config de Prisma 7
├── proxy.ts                          # Auth + redirects (Edge runtime)
├── vercel.json                       # Cron schedule
├── next.config.ts                    # Config de Next.js
├── tsconfig.json                     # Config de TypeScript
└── package.json
```

---

## Arquitectura

El backend sigue una **arquitectura por capas** estricta. La regla de
oro: las dependencias siempre apuntan hacia adentro, nunca hacia
afuera.

```
Page / Componente UI
       │ invoca
       ▼
Server Action (src/actions/)
       │ valida input + orquesta
       ▼
Service (src/services/)
       │ aplica reglas de negocio
       ▼
Repository (src/repositories/)
       │ única capa que toca Prisma
       ▼
Prisma Client (src/lib/prisma.ts)
       │
       ▼
PostgreSQL
```

**Frontend** sigue **Atomic Design**:

- **Atoms** — primitivos puros (Button, Input, Label). No tienen
  lógica de negocio.
- **Molecules** — combinaciones de atoms (FormField, SearchInput).
  Sin fetch, sin reglas de negocio.
- **Organisms** — secciones complejas que reciben datos por props y
  delegan mutaciones a Server Actions.
- **Templates** — layouts (PageLayout).

**Auth flow**:

```
1. Usuario → /login
2. loginAction valida con Zod → authService.verifyCredentials
3. Si OK: crea JWT (jose, HS256) y setea cookie httpOnly + secure
4. proxy.ts (Edge) verifica el JWT en cada request a /citas/*
   - Si falta o es inválido: 307 a /login?next=<path>
   - Si OK: agrega headers x-user-id y x-user-email al response
5. Server Components / Actions usan requireSession() para leer la sesión
   - Filtran todas las queries por session.userId
   - Ownership se enforcea a nivel service (mensaje genérico en
     404 para no leakear existencia)
```

---

## Comandos útiles

```bash
# ── Desarrollo ──
pnpm dev                              # Servidor de desarrollo
pnpm tsc --noEmit                     # Type-check
pnpm lint                             # ESLint

# ── Base de datos ──
pnpm prisma migrate dev --name X      # Nueva migración
pnpm prisma migrate deploy            # Aplicar migraciones (prod)
pnpm prisma generate                  # Regenerar cliente
pnpm prisma db seed                   # Cargar datos iniciales
pnpm prisma studio                    # GUI de la base

# ── Build ──
pnpm build                            # Compilar para producción
pnpm start                            # Servir el build

# ── Tests / smoke ──
pnpm tsx scripts/test-session.ts      # Generar un JWT (curl testing)
pnpm tsx scripts/test-delete.ts       # Validar delete + idempotencia
pnpm tsx scripts/test-reminder.ts     # Validar lookup + render del email
pnpm tsx scripts/test-audio-converter.ts  # Validar conversión a MP3
pnpm tsx scripts/test-users.ts        # Validar CRUD de usuarios
```

---

## Seguridad

- **Contraseñas** hasheadas con `bcryptjs` (cost factor 12)
- **Sesiones** firmadas con HS256 + secret de ≥32 caracteres en
  cookie `httpOnly`, `secure` (en prod) y `sameSite: "lax"`
- **Validación de entrada** con Zod en todas las Server Actions y en
  la query del cron
- **Timing-safe** el branch de "usuario no encontrado" en login hace
  un `bcrypt.compare` contra un hash dummy para evitar que un atacante
  enumere emails por tiempo de respuesta
- **Ownership** se chequea en todos los servicios (`session.userId`
  filtra las queries; `findById` y `delete` verifican pertenencia)
- **CSRF** mitigado por Next.js para Server Actions (firma interna
  del Next-Action header)
- **Open-redirect** mitigado en el `?next=` del login: Zod valida que
  sea un path relativo que empiece con `/` y no `//`
- **Proxy en Edge Runtime** corre antes de cualquier Server Component;
  cualquier path que no sea `/login` o asset estático requiere sesión
  válida
- **Endpoint del cron** protegido con Bearer token; no se ejecuta
  nada sin `Authorization: Bearer ${CRON_SECRET}`

Para reportar vulnerabilidades, abrí un issue privado en el
repositorio.

---

## Solución de problemas

### "Missing required env var: GMAIL_USER" al hacer build

El `EMAIL_CONFIG` se lee **lazy** (sólo cuando se necesita enviar un
mail), pero el endpoint del cron chequea el `CRON_SECRET` desde
`process.env` directamente. Si tu build local falla con ese error
durante la fase de "collect page data", asegurate de tener un valor
(aunque sea dummy) en `GMAIL_USER` en tu `.env`.

### El recordatorio no se manda aunque hay citas

1. Verificá los logs de la función en Vercel: **Project → Logs**.
   El endpoint loguea una línea por corrida.
2. Probá manualmente con curl (ver [Probar el endpoint del cron
   manualmente](#probar-el-endpoint-del-cron-manualmente)).
3. Verificá que `EMAIL_TO` esté bien escrito (case-insensitive, debe
   matchear el email de un usuario **o** un email válido).
4. Si Gmail rechaza la conexión, puede ser que la app password haya
   expirado o que la cuenta tenga 2FA desactivado. Regenerala.

### "Unauthorized" en el cron

El token en `Authorization: Bearer <X>` no coincide con
`process.env.CRON_SECRET` en producción. Asegurate de que la variable
esté definida en **Vercel → Project Settings → Environment
Variables** y que el deploy la haya tomado (redeploya si fue
modificada).

### Errores de Prisma: "Adapter not configured"

Este proyecto usa el adapter de Postgres (`@prisma/adapter-pg`)
porque Prisma 7 lo requiere. Si copiaste el `lib/prisma.ts` a otro
proyecto, asegurate de usar el patrón del adapter. Ver
[`lib/prisma.ts`](./lib/prisma.ts).

### Hot reload no toma cambios en Server Actions

Turbopack a veces cachea las actions. Si pasa, pará y re-levantá
`pnpm dev`.

### "Missing environment variable: CLOUDFLARE_R2_*" al subir un adjunto

Asegurate de tener las cuatro variables obligatorias en `.env` (o en
Vercel → Project Settings → Environment Variables):

- `CLOUDFLARE_R2_ACCOUNT_ID`
- `CLOUDFLARE_R2_ACCESS_KEY_ID`
- `CLOUDFLARE_R2_SECRET_ACCESS_KEY`
- `CLOUDFLARE_R2_BUCKET_NAME`

Después de tocar las env vars en Vercel, **redeploya** — Vercel no
las toma en runtime para las funciones serverless ya activas.

También verificá que el API token tenga permisos de **Object Read &
Write** sobre el bucket. Read-only hace fallar las subidas con un
403 desde el endpoint S3.

### El conversor de audio falla con "No se encontró el binario de FFmpeg"

El hook `postinstall` debería copiar el binario a `.bin/ffmpeg`. Si
no lo hizo:

```bash
node scripts/setup-ffmpeg-binary.mjs
```

Y verificá que `.bin/ffmpeg` exista y sea ejecutable:

```bash
ls -la .bin/ffmpeg
./bin/ffmpeg -version
```

En Vercel, asegurate de que `.bin/` no esté en `.vercelignore`
(debería estar commiteado o regenerado por el `prebuild`).

### El conversor devuelve 500 o se queda cargando

- **Timeout**: audios muy grandes cerca del límite de 25 MB pueden
  superar los 60 s de `maxDuration`. Subí el plan de Vercel (Pro
  permite `maxDuration: 300`) o achicá el audio antes de subirlo.
- **Formato no soportado**: si el `Content-Type` no es de audio, o
  el archivo está corrupto, FFmpeg retorna error. Probá convertirlo
  primero con `ffmpeg -i input.xxx output.mp3` en local.

---

## Licencia

Privado / no publicado.
