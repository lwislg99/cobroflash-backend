# SCRUM-1581 · El banco PGlite de la casa: `sslmode=disable` siempre, y una sonda que dice en qué paso se quedó (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:15:50Z
A9: comprobación → `tests/scrum1581-banco-pglite.test.mjs`
Mutaciones: catálogo → `tests/scrum1581-banco-pglite.test.mjs`

## El defecto

`pglite-socket` 0.0.22 no contesta al SSLRequest. Sin `sslmode=disable` en la URL, Prisma espera 5 s por conexión y dice «Can't reach database server» con el servidor levantado (5.026 y 5.016 ms el 23-dic, c.23989). Con el parámetro, 32 y 16 ms. Con la 0.3.4 no pasa.

## Qué hay ahora

`tests/_banco-pglite.mjs`:

- `montarBancoPglite({ PGlite, PGLiteSocketServer, ddl })` recibe las clases de quien lo llama: el repo no gana ninguna dependencia. Escucha sólo en 127.0.0.1 y exige una base acabada en `_test`.
- Antes de devolver la URL abre una conexión de verdad y espera a que el servidor admita consultas. Si no llega, para lo que levantó y lanza con el paso y qué hacer.
- `sondearPostgres(url)` hace lo mismo con la URL de cualquiera. Si la URL no trae `sslmode=disable`, empieza por el SSLRequest, como Prisma. Nunca pone la URL en el motivo.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Un banco de la casa en `tests/`, y su URL siempre lleva `sslmode=disable` | `tests/_banco-pglite.mjs` · caso ① |
| Conexión real con tope; si no contesta, dice el paso y qué hacer, contra un servidor fabricado que se calla como la 0.0.22 | casos ② (SSLRequest) y ③ (arranque) |
| Nadie en `tests/`, `scripts/` o `src/` levanta un `PGLiteSocketServer` sin el banco, con un positivo sembrado | casos ⑥ (siete formas sembradas) y ⑦ (el árbol; el propio banco es el positivo vivo) |
| Sin dependencia nueva en `package.json` | el diff no toca `package.json` ni el lock |
| La lección va a A10 si sirve a todos | propuesta abajo, sin aplicar |

## Rojo y mutaciones

Sin el banco, el test no carga. Las cuatro mutaciones declaradas caen por su caso: la URL sin el parámetro, dar la URL sin mirar la sonda, saltarse el SSLRequest y no parar lo levantado. Base sin mutar: 7 de 7.

## Lo que no está medido

- **Este banco contra PGlite de verdad.** No está instalado en ningún sitio que haya encontrado y el encargo prohíbe instalarlo. Los servidores del test son fabricados. Lo medido con las versiones reales es el defecto y el efecto del parámetro (c.23989), y una propuesta anterior de este banco con la 0.0.22 y la 0.2.14 (c.20460). Este código es nuevo: quien lo use primero lo comprueba al montarlo, porque la sonda corre sola.
- **El censo no ve** una clase que llegue por parámetro con otro nombre, ni un nombre de paquete armado a trozos. Tampoco mira `docs/`: allí hay copias congeladas de bancos, algunas sin el parámetro.

## Propuesta para A10 (no aplicada)

> Un servidor que acepta la conexión y se calla parece un servidor lento: el banco dice en qué paso se quedó. (SCRUM-1581)
