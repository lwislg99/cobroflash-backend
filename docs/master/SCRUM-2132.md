# SCRUM-2132 · La tanda gateada abre la base declarada, no la del `.env` del árbol

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T13:47:00Z (hora de GitHub)

Puesto S5. `scripts/staging-gated.mjs` es del fundador (CODEOWNERS): este cambio **no se empuja sin su sí**.

## Qué pasaba

Si al generar el cliente de Prisma hay un `.env` en el árbol, importar Prisma carga ese `.env`. El script lo importaba arriba del todo, antes de elegir la clave, así que ese `.env` le ganaba a `YAQU_ENV_FILE`. Es el fallo de SCRUM-1887, en el otro script que toma el turno de staging.

## Qué cambia

Prisma se importa justo antes de abrir la conexión, con la clave ya elegida y comprobada. No cambia qué bases admite el guard, ni el turno, ni la tanda. Los procesos hijos siguen heredando la clave ya elegida.

Una consecuencia, igual que en SCRUM-1887: si el único `.env` es el que Prisma tenía guardado y nadie ha declarado nada, la tanda para y dice qué falta, en vez de correr contra esa base.

## Medido

Con un `.env` falso en una carpeta desechable y un Prisma de mentira que sale en cuanto lo llaman. Ningún `.env` real abierto, ninguna conexión hecha y ninguna tanda lanzada.

- **Antes:** con `YAQU_ENV_FILE` puesto, abría `del_arbol_test`. 2 de los 4 casos, en rojo.
- **Después:** abre `declarada_test`. 4 de 4 en verde.
- **Sin `.env`:** verde antes y después. No cambia nada.

| aceptación | dónde se ve |
|---|---|
| Con un `.env` falso y `YAQU_ENV_FILE` a otro fichero, gana `YAQU_ENV_FILE` | `tests/scrum2132-la-tanda-abre-la-base-declarada.test.mjs`, casos 2 y 3 |
| Sin `.env`, nada cambia | el mismo test, caso 4 |
| Nunca se abre ni se imprime un `.env` real | el mismo test: borra las claves heredadas y corre en una carpeta desechable |

Mutaciones: catálogo → `tests/scrum2132-la-tanda-abre-la-base-declarada.test.mjs`

A9: sin fallo que generalice — el primer rojo era falso (el script no encontraba `tests/` en la carpeta desechable) y se vio al leer el mensaje, no el recuento.
