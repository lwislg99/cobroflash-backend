# SCRUM-2021 · Segundo factor (app autenticadora) para entrar al panel: DISEÑO

**Medido contra:** `origin/main` = `6c08f768d291d95ad787a54367525998071cbf2f` · 2026-12-25T01:49:03Z
A9: sin fallo que generalice — es un documento de diseño; no cambia código, esquema ni dependencias.

**Puesto:** S0 con S1 · **Rama:** `scrum-2021-diseno-segundo-factor` · 25-dic-2026

El diseño está en `docs/diseno/segundo-factor.md`. Recomienda hacerlo opcional para los clientes y obligatorio para la cuenta de
plataforma, después de que arranquen los primeros electricistas. No se construye nada sin el sí del fundador.

## Leído en el código, no ejecutado

| afirmación del diseño | dónde |
|---|---|
| Se entra con enlace o código del correo, sin contraseña; la sesión dura 30 días | `src/modules/auth/domain/auth.service.ts` |
| `getSession` solo acepta filas de tipo `session` | el mismo fichero |
| Enlace y código comparten `abrirSesionDesde`; el acceso de pruebas crea su fila aparte | el mismo y `src/modules/auth/app/routes/auth.routes.ts` |
| Ya hay cifrado AES-256-GCM con clave maestra fuera de la base | `src/core/conexiones/cifradoDeClaves.ts` |
| `qrcode` ya es dependencia | `package.json` |

Antes de este documento no había ningún diseño de segundo factor en el repo (`git grep` de «segundo factor», TOTP y 2FA). Lo que SCRUM-102
llama «segundo factor» es otra cosa: el permiso de la cuenta de plataforma.

## Pendiente

Las cuatro decisiones del fundador (§6 del diseño) y la firma de los textos.

# APÉNDICE SCRUM-2021b · Refuerzo del acceso: se guarda la huella del token

**Medido contra:** `origin/main` = `6c08f768d291d95ad787a54367525998071cbf2f` · 2026-12-25T01:50:55Z
A9: comprobación → `tests/scrum2021b-huella-del-token.test.mjs`
Mutaciones: catálogo → `tests/scrum2021b-huella-del-token.test.mjs`

**Puesto:** S0 con S1 · **Rama:** `scrum-2021b-refuerzo-del-acceso` · 25-dic-2026

## Qué cambia

`auth_sessions.token` guarda la huella SHA-256 del token (`h2:…`), en la misma columna. Sin cambio de esquema y sin tocar ninguna
fila que ya exista. Lo hace `src/modules/auth/domain/tokenDeAcceso.ts` y pasan por él las cuatro puertas que escriben la fila:
enlace de acceso, invitación, sesión y acceso de pruebas de staging.

- **Nadie tiene que volver a entrar.** Los tokens nuevos llevan el prefijo `y2_` y se buscan por su huella; los de antes se
  buscan como hasta ahora, hasta que caduquen. El token dice de cuál es, así que siempre es una sola consulta.
- **Un valor con forma de huella no es un token:** no se busca.
- El código de 6 cifras del correo sale ahora del valor guardado, que es lo que el servidor tiene al canjearlo. Los correos
  enviados antes del despliegue siguen valiendo, por enlace y por código.

## Vuelta atrás

Revertir el commit. Las sesiones y los enlaces creados con él dejan de encontrarse: esas personas vuelven a entrar pidiendo
otro correo, y las invitaciones pendientes se reenvían. Lo anterior al cambio no se ve afectado. No hay datos que deshacer.

## Quién lee o escribe `auth_sessions`

| quién | qué hace con el token |
|---|---|
| `auth.service.ts` (enlace, código, invitación, sesión, cierre) y `auth.routes.ts` (acceso de pruebas) | escribe y busca: cambiado |
| `entornoApp.service.ts`, `soporteAdmin.routes.ts` | van por `id`: no lo usan |
| `supresionMerchant.service.ts`, `team.service.ts`, `borradoMerchant.ts` | caducan o borran por empresa o miembro: no lo usan |
| `portabilidadCompleta.ts` | excluye la tabla de la exportación |
| `scripts/backup-dump.mjs` | copia la tabla con su valor guardado |
| `scripts/pasada-real-etiquetas-del-documento.mjs`, `scripts/capture-demo.mjs` | siembran un enlace con el formato de antes: sigue valiendo |

## Pendiente

- Retirar la búsqueda del formato de antes, a partir de 30 días después del despliegue.
- El origen de la dirección IP va aparte: falta medirlo.

## Permiso y ajuste de tres pruebas (26-dic-2026)

Permiso del fundador, en la ventana del orquestador, 2026-12-26T18:01:05Z (`f09b551c-618f-4954-a529-4d79f7a738c1`): «sí, sube el
refuerzo de las llaves de acceso y ajusta esas tres pruebas».

`scrum1555b`, `scrum2042` y `scrum92` leían de la fila el token con el que entran. Ahora lo toman de donde lo recibe la persona:
la cookie o el correo. Lo que exigen no cambia. Para eso `tests/_banco-camino-real.mjs` devuelve además las cookies de la respuesta.

Permiso para declarar la prueba nueva en `scrum419`, 2026-12-26T22:44:13Z (`2b742986-cfb3-46aa-b049-2c265bae1b3f`): «sí, cambia la
prueba del aviso de editar y apunta en la lista la prueba nueva de las llaves de acceso, y sube las dos cosas».
