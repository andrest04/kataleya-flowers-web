# AGENTS.md

Landing + admin para **Kataleya Flowers**, florería real en Lima, Perú. Negocio en producción — los cambios son reales.

**Estado:** Post-audit (Phases 1–5). Las convenciones de este archivo son **vinculantes** y la mayoría están **automatizadas** vía ESLint custom rules (`eslint.config.mjs`). Antes de pedir una excepción, lee `QA/audit/`.

**Autoridad por tema — este archivo no repite ese contenido:**

| Tema | Fuente |
|---|---|
| Audiencia, marca, principios de producto | [`docs/product.md`](docs/product.md) |
| Sistema visual: color, tipografía, componentes, contraste | [`docs/design.md`](docs/design.md) |
| Todo lo demás (arquitectura, reglas, patrones) | este archivo |

## Stack

Next.js 16 (App Router, RSC por defecto) · React 19 · TS 5 strict · Tailwind v4 (CSS-only, sin `tailwind.config.*`) · Framer Motion 12 · @dnd-kit · lucide-react · Radix primitives · zod · Neon Postgres (`pg`) · better-auth (login, sobre Neon) · Cloudflare R2 (fotos) con sharp + aws4fetch · Resend (emails transaccionales) · BotID (login) · Bun 1.5 (gestor de paquetes, runtime, tests, lint y tipos) · Playwright · next/font/google (Crimson Text + Mulish).

## Comandos

```bash
bun run dev          # next dev → localhost:3000
bun run dev -- --experimental-https  # HTTPS local: necesario para probar el login admin en Safari
bun run build        # prebuild (scripts/check-no-tailwind-config.mjs) + next build
bun run lint:strict  # bun lint . --max-warnings 0 (lee eslint.config.mjs)
bun run typecheck     # bun check
bun run test       # bun test --parallel (src/**/*.test.ts)
bun run test:integration  # DocumentStore contra Postgres real; exige NEON_TEST_DATABASE_URL de una rama de Neon, nunca la principal
bun --env-file=.env scripts/create-admin.mjs --email=… --name=… --apply  # primer administrador en Neon (invita por correo)
bun --env-file=.env scripts/migrate-neon.mjs --apply  # aplica database/migrations (DATABASE_URL_UNPOOLED, conexión directa)
bun run test:e2e     # playwright test (local, usa el webServer de playwright.config.ts)
bunx playwright test phase1-verify  # regression baseline (DEBE estar verde siempre)
bun run doctor       # bunx react-doctor@0.9.23 (versión exacta fijada) — lint/a11y/bundle/arquitectura
```

Pre-commit (manual, no hay hooks): `bun run lint:strict` + `bun run typecheck` + `bun run test`. CI (`.github/workflows/ci.yml`) corre los mismos tres en cada PR y push a `main`; es el gate de merge.

**Bun:**
- `bun test` y `bun run test` no son lo mismo: el segundo agrega `--parallel`, que aísla los mocks de cada archivo.
- No crear un script llamado `lint` en `package.json`: `bun lint` lo ejecutaría en lugar del linter nativo.
- `bunfig.toml` tiene `env = false`: Bun no carga `.env` por su cuenta, para que tests y scripts nunca usen credenciales reales sin pedirlo. Next sí lo carga; los scripts usan `--env-file=.env`.
- `vercel.json` fija el runtime de las funciones en `1.4.x`, la línea más nueva que admite Vercel (beta). Vercel también instala y compila con su Bun 1.4.x: `bun.lock` y el build deben funcionar en esa línea. En `src/` no usar APIs exclusivas de Bun 1.5.
- `sharp`, `aws4fetch` y `pg` se quedan: `Bun.Image` no recorta (`fit: cover`), `Bun.S3Client` no envía `Cache-Control` y better-auth comparte el `Pool` de `pg`.

**Safari y la cookie de sesión:** la cookie admin es `__Host-a_session`, que exige `Secure`. Chromium y Firefox tratan `http://localhost` como seguro; Safari/WebKit no, así que el login local en Safari solo funciona con `bun run dev -- --experimental-https` (incluido en Next, sin dependencia extra). No relajar `secure` para "arreglarlo".

---

## Antes de tocar código: skills y MCPs obligatorios

Invocar la skill **antes** de trabajar en el área — no improvisar a mano.

| Skill | Cuándo |
|---|---|
| `react-doctor` | Antes de commitear cualquier cambio en componentes React. Existe como `bun run doctor`, pero la skill corre el triage completo. |
| `better-accessibility` | Forms, modales, drag & drop, navegación por teclado, cualquier `aria-*`. |
| `better-colors` | Cualquier cambio de color. La paleta es fija → casi siempre es verificar contraste, no proponer colores. |
| `better-layout` | Maquetar o reordenar secciones/páginas nuevas. |
| `better-typography` | Tipografía, escalas de texto, line-height. |
| `better-ui` | Polish: animaciones Framer Motion, hover states, sombras, íconos lucide-react. |
| `better-writing` | Copy visible al usuario (botones, errores, empty states) — **tuteo, nunca voseo**. |
| `neon:neon-postgres` | Esquema, migraciones, conexiones y consultas de la base. |
| `code-review` | Antes de pedir aprobación de commit en cambios no triviales. |
| `security-review` | Cambios a Server Actions, API routes, o Libro de Reclamaciones (datos de terceros). |

| MCP | Cuándo |
|---|---|
| `neon` | Estado real de la base (proyecto `kataleya-flowers`). Probar cambios de esquema en una rama, nunca primero en `main`. |
| `cloudflare` | Bucket `kataleya-images` y su dominio `img.kataleyaflowers.com`. |
| `codegraph` (`codegraph_explore`) | Antes de leer archivos a mano para entender arquitectura, call flow o impacto. **No** usar Read/Glob/Grep como primer paso en preguntas estructurales. |
| `context7` (`resolve-library-id` → `query-docs`) | Cualquier duda de comportamiento de una librería, framework, SDK o CLI (Playwright, Next, `pg`, better-auth, @dnd-kit, zod…). Consultar la doc **antes** de formular una hipótesis, no después de que fallen dos — vale incluso cuando creés saber la respuesta. Preferirlo a WebSearch para documentación; WebSearch queda para lo que no es doc de librería (investigación de negocio, UX, referencias visuales). |

---

## Reglas vinculantes (ESLint-enforced)

No las silencies: corrige la causa raíz o pide una excepción.

| Regla | Detalle |
|---|---|
| **Nunca `eslint-disable` en `src/`** | Ni inline ni de archivo. Todo warning/error se soluciona en la causa raíz. En `tests/` se acepta con razón en la misma línea. |
| **`next/image` siempre** | `<img>` nativo prohibido. |
| **Sin `any`** | Usar `unknown` con narrowing. |
| **Promises** | Toda promise `await`/`then`/`catch`. No pasar async a handlers `void`. |
| **Framer Motion** | Siempre `LazyMotion + m`, **nunca** `import { motion }`. Standalone sin `LazyMotion` OK: `useMotionValue`, `animate`, `useInView`. |
| **Colores** | Nada de hex/`rgb`/`rgba` hardcodeado en `style={{}}` ni en clases arbitrarias (`text-[#fff]`). Solo `var(--color-*)` o `color-mix(in srgb, …)`. *Excepción:* valores dinámicos de DB en `style` (ej. `backgroundColor: colorDef.hex`). |
| **Datos de negocio** | Nunca hardcodear teléfono / `wa.me/…` / handle Instagram — importar de `BUSINESS`. `src/lib/constants.ts` es el único archivo exento de `no-restricted-syntax`. |
| **z-index en className** | Solo `z-50` (WhatsAppFloat), `z-[90]` (Navbar), `z-[100]` (LightboxDialog). Excepciones inline documentadas: skip link `zIndex: 200`, Hero `var(--z-hero-overlay)` (=10). |
| **Varias** | `react/jsx-key` en listas · `no-console` (warn — `warn`/`error` OK, `log` no) · `simple-import-sort` (warn, será error). |

## Reglas vinculantes (no auto-enforced)

| Regla | Detalle |
|---|---|
| **Cero comentarios en producción** | Sin `//`, `/* */` ni JSDoc — el código se explica por nombres. *Excepciones:* `tests/` y `*.spec.ts` sí pueden tener comentarios; las directivas funcionales (`eslint-disable`, `@ts-expect-error`) no cuentan como comentario y **no se borran**. |
| **Una responsabilidad por componente UI** | Superar ~100 líneas es *trigger de revisión*, no infracción: parar y evaluar. Si sigue siendo UNA responsabilidad (markup denso, variantes del mismo concepto) se queda; si acumuló responsabilidades, dividir en carpeta con `index.tsx` orquestador (ej. `HeroSection/`). One component per file. |
| **No modales custom** | Usar `LightboxDialog` / `ConfirmDialog`. |
| **No SVG inline** para íconos comunes | Usar `lucide-react`. |
| **No `@import url(...)` Google Fonts** en CSS | Render-blocking — usar `next/font/google`. |
| **No duplicar `NAV_LINKS`** | Re-exportar de `src/lib/navigation.ts`. |
| **Requieren aprobación explícita** | Tocar la paleta · agregar dependencias · modificar `app/layout.tsx` (afecta toda la app). |
| **`server-only` en módulos con secretos** | Todo módulo que lee secretos (claves de R2, conexión de Neon, Resend) importa `'server-only'` en la primera línea: `src/lib/imageStorage/{r2Config,r2Client}.ts`, `src/lib/database/{index,neon/pool,neon/sharedPool,neon/provider}.ts`, `src/lib/auth/neon/index.ts`, `src/lib/email/resendProvider.ts`. El paquete lo trae `next` (sin dependencia propia); `src/testSetup/serverOnly.ts` (preload de `bunfig.toml`) lo reemplaza en los unit tests. Si un client component termina importándolo, el build falla — corregir el import, no quitar la guarda. |
| **Nombres de tablas** | Salen de `COLLECTIONS` (`src/lib/database/collections.ts`), sin secretos ni `server-only`. |
| **`lib/` no importa `features/`** | La dependencia va siempre `features → lib`. Reglas de un dominio viven en su feature (p. ej. `features/landing/rules/`), primitivas genéricas en `lib/`. |

## Fuentes únicas de verdad

| Qué | Dónde |
|---|---|
| `BUSINESS` — teléfono, WhatsApp, Instagram, horarios, ubicación, website | `src/lib/constants.ts` |
| `NAV_LINKS` — Navbar/constants.ts y Footer re-exportan | `src/lib/navigation.ts` |
| Tokens de color y fuentes (definición CSS) | `globals.css` |
| **Cuándo usar cada color, contraste, componentes** | [`docs/design.md`](docs/design.md) — autoridad única |

**Paleta: fija, no se toca sin aprobación.** Tokens: `--color-primary` · `--color-secondary` · `--color-accent` · `--color-cream` · `--color-dark` · `--color-whatsapp`, más derivados `color-mix` (`--color-muted/-surface/-border`) y los tokens de contraste (`--color-gold-text`, `--color-gold-text-dark`). Fonts expuestas como `--font-heading` / `--font-body`.

⚠️ **No memorices los hex desde aquí — lee `docs/design.md`.** Varios tokens tienen restricciones de accesibilidad (el dorado falla AA como texto sobre fondos claros) que solo están documentadas ahí.

---

## Arquitectura — Feature Folders

Cada dominio agrupa `components/hooks/queries/actions/schemas/utils/types`.

```text
src/
├── app/                      # App Router
│   ├── layout.tsx            # metadata, fonts, JSON-LD Florist, skip link → #main-content
│   ├── globals.css           # Tailwind v4 + CSS custom properties
│   ├── sitemap.ts robots.ts manifest.ts opengraph-image.tsx   # file-based metadata API
│   ├── (public)/             # landing (page.tsx), catalogo, buscar y libro-de-reclamaciones
│   ├── (admin)/admin/        # page · inicio · productos · categorias · reclamos · configuracion (auth)
│   ├── (auth)/login/
│   └── api/images/{upload,source} · api/admin/{product-color-usage,flower-type-usage}
├── components/
│   ├── shared/               # Navbar, Footer, WhatsAppFloat, BusinessHoursBadge
│   └── ui/                   # design system + primitives/ (shadcn/Radix)
├── features/
│   ├── landing/              # components/ (HeroSection/, ContactSection/…), queries/, rules/ (límites e identidad de secciones del home)
│   ├── catalog/              # incl. utils/filterProducts.ts (único motor de filtros)
│   ├── admin/                # actions (requireAdmin+zod+AdminActionResult), queries, schemas, utils/{auth,slugify}
│   ├── complaints/           # libro de reclamaciones: formulario, panel admin y emails
│   └── settings/             # site settings (getSiteSettings)
└── lib/
    ├── constants.ts · navigation.ts
    ├── auth/                 # AuthService + neon/ (better-auth, administradores), cookieSessionStore, admin.ts (requireAdmin)
    ├── database/             # puerto DocumentStore (types.ts) + neon/ (adaptador Postgres) + collections.ts + repositories/*
    ├── rateLimit/            # RateLimiter sobre DocumentStore (colección rate_limits)
    ├── validation/           # primitivas zod genéricas (primitives.ts)
    ├── imageStorage/         # puerto ImageStorageProvider sobre R2; exige todas las variables R2_* y solo acepta URLs propias (ownedImageUrl.ts)
    └── email/
```

**Rutas:** landing usa anchors `#hero #catalogo #nosotros #contacto`. Catálogo `/catalogo/[categoria]/[slug]`. Rutas dinámicas exportan `generateStaticParams`.

**Datos:** Neon Postgres es la única fuente (landing pública + admin CRUD), vía `src/lib/database/repositories/*`, que hablan solo con el puerto `DocumentStore` (`src/lib/database/types.ts`): `listAll` · `findOne` · `getById` · `create` · `update` · `delete` · `increment` (contador atómico, crea el documento si falta) · `deleteExpired` (borra por campo de fecha, con límite) · `runInTransaction`. El adaptador es `src/lib/database/neon/` (Postgres con `pg`, exige `DATABASE_URL`); tablas y columnas permitidas viven en `neon/schema.ts` y deben coincidir con `database/migrations/`; los tests usan `src/lib/database/testUtils/fakeDocumentStore.ts`. Las formas de fila viven en el `repository.ts` de cada repo (no hay archivo central de filas).

**Dos tipos `Product` a propósito:** `src/lib/database/repositories/products/types.ts` es el modelo persistido completo (assignments, `productImages`, `displayOrder`, `isActive`, timestamps) que usan admin y queries; `src/features/catalog/types/index.ts` es la proyección pública, más chica y con opcionales, que consumen las vistas del catálogo. `features/catalog/queries/mappers.ts` convierte uno en otro. No fusionarlos: la vista pública no debe arrastrar campos de admin. Categorías base (6): Amor y Romance, Cumpleaños, Orquídeas Premium, Flores Amarillas, Corporativo y Eventos, Condolencias. Filtros client-side (texto, categoría, precio S/30–800, colores, flores) en `filterProducts.ts`.

**Rate limiting:** `src/lib/rateLimit/` cuenta intentos con `DocumentStore.increment` en la colección `rate_limits` (`count`, `expires_at`) y limpia ventanas vencidas con `deleteExpired` sobre `expires_at`. El login admin falla cerrado si el limitador no responde; el libro de reclamaciones usa `createFailOpenRateLimiter`. La tabla la crea `database/migrations/`.

---

## Server Actions (admin) — patrón obligatorio

Toda action en `features/admin/actions/` **debe**:

1. **Llamar `await requireAdmin()` primero** (`features/admin/utils/auth.ts`, que re-exporta `src/lib/auth/admin.ts`) y mapear errores con `failureFromUnknown`. `requireAdmin` está envuelto en `cache()` de React (una verificación por request) y delega en `auth.requireAdmin()`: valida la sesión de la cookie (`getCurrentUser`) **y** el rol `admin` sin bloqueo (`isAdmin` en `src/lib/auth/neon/provider.ts`); si no, lanza `AuthError` `UNAUTHENTICATED` o `FORBIDDEN`. No hay wrapper HOF: cada action lo llama explícitamente.
   *Operacional:* el primer administrador se crea con `scripts/create-admin.mjs`; sin uno, nadie entra al panel.
2. **Validar input** con schema zod de `schemas/` (primitivas genéricas en `src/lib/validation/primitives.ts`; `slug`, `storedImageUrl` y taxonomía en `features/admin/schemas/common.ts`).
3. **Devolver `AdminActionResult<T>`** (`src/lib/auth/admin.ts`):
   ```ts
   type AdminActionResult<T = undefined> =
     | { success: true; data?: T }
     | {
         success: false;
         error: string;
         code?: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'VALIDATION' | 'INTERNAL' | 'COLOR_IN_USE' | 'FLOWER_TYPE_IN_USE';
         issues?: ZodIssue[];
       };
   ```
4. **URLs de imagen** pasan por `imageStorage.isOwnedUrl` (`@/lib/imageStorage`) o el schema `storedImageUrl` de `schemas/common.ts`.
5. **`revalidatePath`:**
   - *Productos:* `/`, `/catalogo`, `/catalogo/{cat.slug}`, `/catalogo/{cat.slug}/{slug}`, `/admin/categorias`.
   - *Categorías:* `/`, `/catalogo`, `/catalogo/{slug}` (cada slug afectado), `/admin/categorias`.

**Queries admin** (`features/admin/queries/*`, `features/complaints/queries/*`) también llaman `await requireAdmin()` antes de leer — el layout no basta. `src/app/(admin)/layout.tsx` usa `requireAdminOrRedirect()`, que redirige a `/login`.

**Guarda en tests:** `src/features/admin/actions/adminActionsAuth.test.ts` recorre todas las actions exportadas (más `updateComplaint`) y falla si alguna toca repositorios, storage o `next/cache` sin admin; `src/features/admin/queries/adminQueries.test.ts` hace lo mismo con las queries. Toda action o query nueva debe pasar esa guarda.

**No cambiar el contrato `AdminActionResult<T>` ni la firma al evolucionar autorización.**

**Login** (`features/admin/actions/auth.ts`, `loginAction`): primero `checkBotId()` (BotID; un bot recibe el fallo genérico `INTERNAL`), luego zod, luego throttling (`login-ip` 20 y `login-email` 5 intentos por 15 min, fail-closed), luego `auth.login`, que además rechaza con `FORBIDDEN` al usuario sin rol `admin` y revoca su sesión. Contrato:
```ts
type LoginResult =
  | { ok: true }
  | { ok: false; error: string; code?: 'VALIDATION' | 'INVALID_CREDENTIALS' | 'FORBIDDEN' | 'RATE_LIMITED' | 'INTERNAL' };
```

**Recuperar contraseña** (mismo archivo, acciones públicas): `/login` enlaza a `/recuperar-contrasena`, cuyo `requestPasswordRecoveryAction` corre BotID → zod → `recovery-ip` 10 y `recovery-email` 3 por hora (fail-closed) y responde siempre el mismo éxito genérico. El envío corre en `after()`: `auth.requestPasswordRecovery` busca el usuario por email y solo envía el enlace si es administrador; cualquier otro caso o error se traga y se loguea sin email ni secretos. El correo sale por Resend y lleva a `/restablecer-contrasena?userId&secret`, donde `resetPasswordAction` corre BotID → link válido (si no, `INVALID_LINK`) → contraseña repetida dos veces con al menos 8 caracteres, una mayúscula, un número y un carácter especial, y puntaje zxcvbn ≥ 3 (el tope de 256 se valida pero no se muestra) → `reset-ip` 10 por 15 min (fail-closed) → guarda la contraseña y revoca todas las sesiones. Éxito → `/login?reset=ok`. La política vive en un solo lugar para cliente y servidor: `features/admin/schemas/passwordPolicy.ts` (criterios, etiquetas, schema zod, client-safe) y `passwordStrength.ts` (zxcvbn-ts con diccionarios common + es-es; el server lo importa directo y `ResetPasswordForm` lo carga con `import()` dinámico al escribir, para dejar los diccionarios fuera del bundle inicial; si la carga falla, el botón se habilita con los 4 criterios y decide el server). El formulario muestra barra de seguridad (Radix `Progress` + etiqueta de texto), checklist en vivo y deja «Cambiar contraseña» deshabilitado hasta cumplir todo. Códigos: `VALIDATION` (con `fieldErrors`) · `INVALID_LINK` (vencido, usado o malformado) · `WEAK_PASSWORD` · `RATE_LIMITED` · `INTERNAL`. El origen del link sale de `SITE_URL` (`src/lib/auth/recoveryUrl.ts`; si falta o no es http(s), `BUSINESS.website`), **nunca** del header `Host`. Ambas rutas están en `protect` de BotID (`src/instrumentation-client.ts`).

**better-auth** (`src/lib/auth/neon/`, tablas `auth_*` de `database/migrations/0002_admin_auth.sql`) resuelve el login; exige `BETTER_AUTH_SECRET` (32+ caracteres). Reglas: el registro público está cerrado y el handler HTTP de better-auth **no** se expone; la cookie lleva el token firmado con HMAC y cada request lee sesión, rol `admin` y bloqueo desde la base, sin caché; los enlaces de contraseña (recuperación 1 h, invitación 48 h) guardan solo su hash, sirven una vez, los envía Resend y uno nuevo anula el anterior.

**Administradores** (`/admin/administradores`): invitar, reenviar y quitar acceso pasan por `AdministratorDirectory` (`src/lib/auth/administrators.ts`). Quitar acceso borra la cuenta y sus sesiones en una transacción con bloqueo: solo un administrador activo puede hacerlo y nunca sobre sí mismo, así que siempre queda al menos uno. Límites: `invite-actor` 20 e `invite-recipient` 3 por hora, fail-closed.

**Cookie de sesión:** `__Host-a_session` (`src/lib/auth/sessionCookie.ts`), escrita y borrada solo por `src/lib/auth/cookieSessionStore.ts` con `httpOnly`, `secure`, `sameSite: 'lax'`, `path: '/'`. Borrarla con `cookies().delete(name)` a secas emite un `Set-Cookie` sin `Secure` que el navegador rechaza para nombres `__Host-`: se borra con `set(name, '', { ...opciones, maxAge: 0 })`. No hay `proxy`/middleware: la autorización vive en `requireAdmin`, no en el borde.

**Slugs en edición:** preservar el original (no regenerar al cambiar `name`); regenerar solo opt-in (botón explícito). Server: mismo slug → no regenera; distinto → acepta. Impl: `useProductForm.autoSlug`, `CategoryForm` `readOnly` + botón.

**API routes** (`/api/images/*`, `/api/admin/*`): `await requireAdmin()` y mapear `AdminAuthError` a 401 (`UNAUTHENTICATED`) o 403 (`FORBIDDEN`) · upload: exigir mismo origen y `content-length`, validar folder con `isAllowedImageFolder` (allowlist `productos`, `categorias`, `contenido`), validar bytes/tamaño server-side (`validateImageBytes`) y subir vía `imageStorage.upload` · logs sin secretos.

## Libro de Reclamaciones

- Ruta pública `/libro-de-reclamaciones`; panel autenticado `/admin/reclamos` y `/admin/reclamos/[id]`. El dominio vive en `features/complaints/`.
- Al registrar una hoja se envía por Resend una copia al consumidor y una notificación al negocio.
- Plazo operativo: 15 días hábiles. El cálculo excluye sábados y domingos, pero **no** feriados peruanos — no presentarlo como cómputo legal exacto sin revisar ese límite.
- No alterar los datos de la hoja ni las plantillas de email sin **preservar el escape HTML de toda entrada pública**.
- El correlativo se toma del contador `counters/complaints-<año>` y la hoja persiste `correlativo` **y** `correlativo_year` (atributo entero, opcional por las filas legacy, que mapean a `null`).
- La impresión usa un `<iframe>` oculto con `srcDoc` y `sandbox="allow-modals allow-same-origin"` (`ComplaintForm/SubmitState.tsx`, HTML de `printDocument.ts`): nunca `window.open` ni `document.write` sobre la página.
- El envío está limitado por IP, y la copia al consumidor por destinatario y por tope global, con `createFailOpenRateLimiter` (`features/complaints/utils/rateLimit.ts`): si el limitador cae, la hoja igual se registra.

## Convenciones Next 16 + estilos

- `params`/`searchParams` son **async** → tipar `Promise<{…}>` y `await`.
- `viewport` se exporta aparte de `metadata`: `export const viewport: Viewport = {…}`.
- RSC por defecto; `'use client'` solo con hooks/eventos browser. Alias `@/*`. `import type {…}` agrupados.
- className: arbitrary values + CSS vars → `bg-(--color-surface)`, `text-(--color-primary)`, `border-(--color-border)`.
- **HeroSection `CAMPAIGN_MODE: 'contact' | 'catalog'`** (tope de `index.tsx`) cambia el CTA principal — entender antes de tocar el hero.

## SEO / metadata

- Cada página relevante exporta `generateMetadata` (`title`, `description`, `alternates.canonical`, `openGraph.images`, `twitter`).
- ⚠️ **Nunca concatenar `BUSINESS.name` en `title` de páginas hijas** — el root template `'%s | Kataleya Flowers'` ya lo agrega (evita duplicado).
- JSON-LD solo vía `<JsonLd data={…} />` (no `<script>` raw). Tipos: `Florist` (root), `Product`/`AggregateOffer` (detalle), `BreadcrumbList`, `ItemList`.
- File-based metadata API vive en `src/app/` (`sitemap/robots/manifest/opengraph-image`) — **no** mover a metadata estática del layout.

## A11y + shared primitives

- Skip link → `id="main-content"`. Forms: `aria-required/-invalid` + `aria-describedby` → `<FieldError id>` (sin `role="alert"`); un solo `<FormError>` de resumen (p. ej. «Revisa los 3 campos marcados.») y, tras un submit fallido, foco al primer `[aria-invalid="true"]` en orden DOM. Un submit fallido conserva lo escrito: el estado del action devuelve los valores y los campos los reponen con `defaultValue` + `key` por intento. `<nav aria-label>`.
- Drag & drop @dnd-kit: usar `ui/SortableList` (sensores Pointer+Keyboard+Touch + `announcements` ES de `SortableList/announcements`). Modales Radix (focus trap/restore/ESC/scroll-lock automáticos). Autocomplete: `role="combobox"` + `aria-autocomplete="list"` + `role="option"`.
- `ui/` disponibles: `LightboxDialog`, `ConfirmDialog` (`default`/`destructive`), `JsonLd`, `Button`, `Input`, `Breadcrumb`, `FormField`, `EmptyState`, `FilterChip`, `PillToggle`, `ToggleSwitch`, `SectionHeader`.

## Tests / seguridad

- Unit tests (`bun:test`) junto al código como `src/**/*.test.ts`; corren en CI (`.github/workflows/ci.yml`: lint strict + `bun check` + `bun test`) en cada PR y push a `main`.
- E2E (Playwright) en `tests/` (+ `helpers/`). **`phase1-verify.spec.ts` = regression baseline, siempre verde.**
- Specs admin leen `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` del env — nunca hardcodear. Bug fuera de scope → `test.fixme` con razón.
- `next.config.ts` (cabeceras en `src/lib/securityHeaders.ts`): HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP `same-origin-allow-popups`, CORP `same-origin` salvo en imágenes, `poweredByHeader: false`. Los GET de `/api/admin/*` y `/api/images/source` rechazan `Sec-Fetch-Site: cross-site` (`src/lib/fetchMetadata.ts`). CSP enforced solo con las directivas sin nonce (`frame-ancestors`, `object-src`, `base-uri`, `form-action`); la política completa sigue en **Report-Only** y reporta a `/api/csp-report` (público, no toca la base). Sin nonces: forzarían renderizado dinámico.
- Google Analytics solo carga en producción, tras aceptar el aviso (`components/shared/AnalyticsConsent`) y nunca en `/libro-de-reclamaciones` (`src/lib/analyticsConsent.ts`). `ANALYTICS_CONSENT_PREVIEW=1` muestra el aviso en local sin cargar GA.

---

## Commits

Conventional Commits en inglés, cortos, presente (`feat: add contact form validation`). **Nunca** `Co-Authored-By` ni metadata de autor.

**Nunca commitear sin aprobación explícita.** Flujo: implementar → lint limpio → usuario prueba → usuario pide commit.

## Sesión (engram)

- **Iniciar:** `mem_context` (`project: kataleya-flowers-web`) + leer archivos antes de modificar.
- **Cerrar:** `mem_session_summary` (qué se hizo, archivos, decisiones) — no opcional.

> El directorio local sigue llamándose `kataleya-flawers-web` (typo histórico), pero engram resuelve el proyecto desde el git remote como **`kataleya-flowers-web`**. Usar siempre el nombre con `o`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
