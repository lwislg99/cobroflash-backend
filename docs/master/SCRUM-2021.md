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
