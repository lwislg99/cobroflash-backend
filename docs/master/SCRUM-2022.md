# SCRUM-2022 · Seguridad en el CI de un repo público: dependencias y secretos

**Medido contra:** `origin/main` = `5dc2e40da4f4488bd493c252b76bd536860657f4` · 2026-12-11T09:15:42Z

A9: comprobación → `scripts/auditoria-dependencias.mjs`

(El fallo: la primera versión daba un «no pude mirar» con el motivo VACÍO, porque supuse la forma del error de npm en vez
de medirla; el motivo viene en `message`, fuera de `error`. Lo fija el caso «registro caído (forma real)» de su
`--autoprueba`, que corre en el workflow antes de cada auditoría.)

**11-dic-2026, ~09:30Z · S5 · `origin/main` = `d2de7ed45` · rama `scrum-2022-auditoria-dependencias` (LOCAL, sin empujar por orden del encargo).**

Hallazgo (d) de S0 en SCRUM-2019: «no hay Dependabot, ni `npm audit`, ni escaneo de secretos en el CI».
Medido aquí: **dos de las tres partes son ciertas y una no.**

## Paso 1 · Qué está activo en GitHub (medido con `gh api`, solo lectura)

| ajuste | estado medido | cómo |
|---|---|---|
| visibilidad | `public` | `GET repos/…` |
| alertas de Dependabot | **apagadas** | `GET …/vulnerability-alerts` → 404; `…/dependabot/alerts` → 403 «disabled for this repository» |
| Dependabot security updates (PR automáticos) | **apagadas** | `security_and_analysis.dependabot_security_updates = disabled`; `…/automated-security-fixes` → `enabled:false` |
| `.github/dependabot.yml` | **no existe** | `git cat-file -e origin/main:.github/dependabot.yml` |
| secret scanning (alertas para el dueño) | **apagado** | `secret_scanning = disabled`; `…/secret-scanning/alerts` → 404 «disabled» |
| push protection (del repositorio) | **apagado** | `secret_scanning_push_protection = disabled` |
| patrones genéricos / validez | apagados | `secret_scanning_non_provider_patterns`, `…_validity_checks = disabled` |
| code scanning | sin análisis | `…/code-scanning/alerts` → 404 «no analysis found» |
| informe privado de vulnerabilidades | apagado | `…/private-vulnerability-reporting` → `enabled:false` |
| checks obligatorios (`protect-main`) | «build + tests (con banco desechable)», «guards de navegador (fuera de la tanda)» | `GET …/rulesets/18770370` |

⚠️ **NO PUDE MIRAR:** la *push protection para usuarios* (de cuenta, no de repo). GitHub dice que «is enabled by default» y que
«stops you from pushing secrets to public repositories». Pero no se lee desde la API del repositorio y no está medida aquí.

## Lo que S0 no vio: el escaneo de secretos SÍ está en el CI, y es obligatorio

`tests/scrum835-credenciales-en-el-historial.test.mjs` (SCRUM-835) barre **todos los blobs alcanzables del historial**: 17 formas
de proveedor y la cadena de conexión, con un suelo de ≥ 5.000 blobs. Corre en la tanda, que decide el check obligatorio, y con
`fetch-depth: 0`. Medido por efecto en el último CI verde de `main`, el run **48737339952** sobre `006b733a`:

    ✔ SCRUM-835 · 🔴 NO HAY NINGUNA CREDENCIAL EN EL HISTORIAL
    · blobs 29686 · leídos 29686 · binarios 1467 · saltados por tamaño (>2097152 B) 0

Por eso **no se añade otro escáner de secretos al CI**: sería el mismo trabajo dos veces. El hueco de verdad es otro, y el CI no
lo puede cerrar: **el CI ve el secreto DESPUÉS del push**, y en un repo público la rama de un PR ya es pública. Lo que lo corta
antes es la **push protection de GitHub**, que es nativa y no de terceros. Va en el GO de abajo.

## Paso 2 · Check informativo de `npm audit` (este commit)

`scripts/auditoria-dependencias.mjs` + `.github/workflows/auditoria-dependencias.yml`. Sin terceros (regla 36): `npm audit`
viene con npm, y `checkout`/`setup-node` son los que ya usa el CI. Permisos `contents: read`, sin secretos, y
`--package-lock-only`, que no instala nada ni corre scripts de paquetes.

**Es un trinquete contra `main`, no un «cero vulnerabilidades»:**

| sale | cuándo |
|---|---|
| 0 ✅ | ningún aviso (paquete + GHSA) que `main` no tenga. La deuda existente se lista en el resumen y no tiñe el PR |
| 1 🔴 | el árbol trae un aviso que `main` no tiene: es culpa del cambio y se arregla en su PR |
| 2 🔴 | no pudo mirar: npm caído, JSON ilegible, informe v1 o población por debajo del suelo (100 dependencias de producción; `main` tiene 231) |

Por qué no es «rojo si hay alguna»: `main` ya tiene 18, y un check rojo en todos los PR por algo que ningún PR ha hecho es
un bloqueo de hecho que enseña a desconfiar de los rojos (la lección de `zona-roja.yml`, SCRUM-168).

### Visto en rojo (A23), sobre el commit `d2ccb36f5` y con `git status` limpio tras cada restauración

| caso | inyección | salida |
|---|---|---|
| verde real | ninguna | `exit 0` · 231 dependencias · deuda 1 crítica/12 altas/5 moderadas · 5 s |
| 🔴 dependencia vulnerable nueva (REAL) | `npm install lodash@4.17.15 --package-lock-only --ignore-scripts` (numstat: package.json +1, package-lock.json +8/−1) | `exit 1`, nombra 5 GHSA de lodash (GHSA-35JH-R3H4-6JHM, GHSA-P6MC-M468-83GW…) |
| 🔴 no pude mirar (REAL) | `npm_config_registry=http://127.0.0.1:9/` | `exit 2`, «connect ECONNREFUSED» en la base y en el árbol |
| autoprueba (en el workflow, antes del real) | informes fabricados | verde con la misma deuda, rojo con aviso nuevo, 7 formas de ciego que salen 2 |
| mutante «el comparador no ve nuevos» | `filter(() => false)` | la autoprueba cae ✔ |
| mutante «sin suelo» | `if (false)` | la autoprueba cae ✔ |
| mutante «el error de npm no es ciego» | `if (false) return {ciego…}` | **sobrevive**, y no es un agujero: la forma real del error de npm no trae `auditReportVersion`, así que lo caza la comprobación siguiente («formato desconocido») y sale ciego igual. Es defensa en profundidad |

La forma real del error de npm con el registro caído es `{ message: "request to … failed, reason: …", error: { summary: "", detail: "" } }`.
El motivo viene FUERA de `error`. La primera versión enseñaba un motivo vacío. Corregido, y fijado en la autoprueba.

Tests que leen `.github/workflows`: 50 ficheros, mismos 17 fallos antes y después, comparados por nombre. En este árbol los 17
caían por falta de `node_modules`. Con `node_modules` enlazado quedan 2, que importan `dist/` (producto compilado) y no llegan a
leer ningún workflow. El CI los corre con su `build`.

## Deuda medida (para un ticket APARTE, no es de este carril)

`npm audit --omit=dev` sobre el lockfile de `main` el 11-dic-2026: **18 paquetes de producción vulnerables** (1 crítico, 12 altos,
5 moderados; 78 avisos distintos). Con las de desarrollo, 44. Los que más pesan:

- **`proxy-addr` < 2.0.8 — CRÍTICO** (GHSA-jqcg-44mw-7w3h, suplantación de IP vía subred IPv4 mapeada en IPv6). Viene de
  `express`. Importa si la app usa `trust proxy`, que es lo habitual detrás de Railway. **No medido aquí si lo usa.**
- `axios` (directa, SSRF por NO_PROXY), `nodemailer` (directa, inyección SMTP/CRLF; el arreglo es versión MAYOR 10.x),
  `zod` (directa, agotamiento de memoria), `body-parser` y `path-to-regexp` (DoS), `form-data` (CRLF), `prisma` (vía
  `@prisma/config`; el arreglo es versión MAYOR 7.x).

Actualizar dependencias toca el producto en ejecución: es otro ticket y otro carril.

## Para el fundador (ajustes del repo = exterior, GO en tarjeta)

1. **Secret scanning + push protection del repositorio.** Corta el secreto ANTES de que se publique. Es lo único que cubre lo
   que el CI no puede. Fuente: docs.github.com «About secret scanning»: *«Public repositories: Secret scanning runs
   automatically for free.»* La push protection de repositorio «requires GitHub Secret Protection to be enabled», y la página
   **no dice** si eso es gratis en un repo público. Se comprueba al encenderlo: si pide pagar, no se enciende.
2. **Alertas de Dependabot** (solo avisos, sin PR). La página de GitHub no dice expresamente si son gratis en un repo público.
   Mismo criterio que en el punto 1.
3. **NO todavía:** Dependabot security updates (abre PR solos) ni `dependabot.yml`. Con 18 paquetes pendientes abriría una
   ráfaga de PR, y aquí los PR se auto-mergean con el check obligatorio en verde. Antes, la decisión sobre la deuda.
4. Paso 3 del ticket: si `auditoria-dependencias` sale limpio una semana, añadirlo a `protect-main` (también es ajuste del repo).

Terceros considerados y **no instalados** (regla 36): un escáner de secretos de terceros en el CI (gitleaks o trufflehog).
**No se propone**, porque el barrido de SCRUM-835 ya cubre ese hueco y la push protection nativa cubre el que queda.

| aceptación (literal) | dónde se ve |
|---|---|
| 1. Medir qué está activo en los ajustes de GitHub (con `gh api`, solo lectura) | este fichero, tabla del paso 1 |
| 2. Proponer UN check informativo primero: `npm audit --omit=dev` y un escaneo de secretos sobre el diff | `.github/workflows/auditoria-dependencias.yml` · `scripts/auditoria-dependencias.mjs`. El escaneo de secretos ya existe en la tanda obligatoria (SCRUM-835, run 48737339952): no se duplica |
| 3. Si los checks salen limpios durante una semana, se proponen como obligatorios | NO HECHO → requiere empujar y una semana de runs; después, GO del fundador para el ruleset |

## SCRUM-2022b · ocho dependencias al día, sin salto mayor (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:14:19Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — el cambio de zod lo cazaron las pruebas de precios y descuentos que ya existían

**El sí:** del fundador, «Sí, ponlas al día» (panel, tarjeta dependencias-2022, 23-dic 14:36:46Z).

Cambia `package-lock.json` y nada más. Orden: `npm update <los ocho> --package-lock-only`, y después `npm ci`.

| paquete | de | a |
|---|---|---|
| axios | 1.12.2 | 1.23.0 |
| body-parser | 2.2.0 | 2.4.0 |
| qs | 6.14.0 | 6.17.2 |
| path-to-regexp | 8.3.0 | 8.4.2 |
| proxy-addr | 2.0.7 | 2.0.8 |
| form-data | 4.0.4 | 4.0.7 |
| follow-redirects | 1.15.11 | 1.16.3 |
| brace-expansion | 5.0.7 · 1.1.12 (desarrollo) | 5.1.6 · 1.1.22 (desarrollo) |

**Paquetes que antes no estaban:** `https-proxy-agent` 5.0.1 (lo trae axios) con `agent-base` 6.0.2, y `content-type` 2.1.0, anidado bajo
body-parser y type-is. **Que se van:** `proxy-from-env` y dos copias anidadas (`statuses`, `iconv-lite`).

**Arrastrados, dentro de su versión mayor:** iconv-lite 0.6.3 → 0.7.3, raw-body 3.0.2, http-errors 2.0.1, type-is 2.1.0, hasown 2.0.4,
es-object-atoms 1.1.2, object-inspect 1.14.0, side-channel 1.1.1, side-channel-list 1.0.1.

Fuera quedan nodemailer y prisma, que son salto mayor, y **zod, que estaba en la lista y se queda en 4.1.11**.

**Por qué zod no sube.** Desde 4.4.0, `multipleOf` da por bueno `0.1 + 0.2` (0.30000000000000004) como número de dos decimales; hasta
4.3.6 lo rechazaba. `src/core/validation/schemas.ts` valida con él precios y descuentos. Con 4.6.7 caen scrum594 y scrum712. Su aviso
se arregla en 4.6.6, así que no hay versión que tenga las dos cosas. Subirlo pide antes que la comprobación de decimales no dependa de
zod, y eso es código de precios: va aparte.

**Autorizado por el fundador**, por escrito, el 23-dic-2026 a las 19:03:49Z:
«subid las nueve, y las dos que ya entraron se quedan»
(ventana del orquestador, uuid `6e062547-c794-46a4-bb48-892e665c9845`, 2026-12-23T19:03:49.655Z).

*Corregido en SCRUM-2173 (23-dic-2026): aquí se citaba el botón del panel de las 18:44:44Z, que no vale como
autorización (`docs/equipo/nunca-mas.md` §3).*

## SCRUM-2022d · el check compara con el main que el árbol lleva dentro (S5, 24-dic-2026)

**Medido contra:** `origin/main` = `09c4b48c0d10a02a88a134f3f564f28f2e892329` · 2026-12-24T07:05:00Z

**El fallo:** de 701 pasadas, las 2 en rojo eran falsas (c.24813). El árbol era la fusión del PR con un main, y se
comparaba con otro más nuevo, traído después: `b54b2bb58` contra `0dce4eaa2` (run 51497073527) y `7efc6160f` contra
`916b6fa09` (run 51417753208). Los avisos que main acababa de arreglar salían como nuevos del PR.

**El arreglo:** en un PR la base es el primer padre de la fusión, el main exacto sobre el que GitHub lo montó. El punto
de bifurcación se probó y no vale en el CI: el árbol ya trae lo que main metió después, y se le cargaría al PR. En local,
sin fusión hecha, sí es la base. Lo que se exige no cambia: que el PR no meta un aviso nuevo.

En el workflow, `fetch-depth: 2` sustituye a traer main. Fuera de un PR se compara consigo mismo y solo lista la deuda,
también a mano sobre una rama. El diff lo vio el orquestador antes de subir.

**Prueba:** `tests/scrum2022d-la-base-es-el-main-que-llevas-dentro.test.mjs`, con git de verdad y la respuesta de npm
fingida. Con la comparación de antes cae el caso de los rojos falsos; un paquete con aviso metido por la rama sigue
cayendo; sin fusión a la vista sale 2.

`scrum723` pierde la excepción de este script, que ya no nombra main fuera de comentarios (autorizado por el orquestador).

Mutaciones: catálogo → `tests/scrum2022d-la-base-es-el-main-que-llevas-dentro.test.mjs`

A9: comprobación → `tests/scrum2022d-la-base-es-el-main-que-llevas-dentro.test.mjs`
