# SCRUM-1998 · El IVA del parte en PORCENTAJE (0-100) + selector en «Poner precios» (S1) · rama `scrum-1998-iva-del-parte-en-porcentaje`

**Medido contra:** `origin/main` = `8a51d6ef8832396ed0df72c4db55ec901bb2159c` · 2026-12-09T10:52:48Z

**Skill UI:** cargada (yaqu-premium-ui). Ningún componente nuevo: el selector es el de la casa
(`tiposDeIva.montar`, SCRUM-611), con el aviso del 10 % de SCRUM-1804. Ningún token nuevo (`--ink`).
Sin estilos inline. Toque de 44 px.

A9: comprobación → `tests/scrum1344-arnes-de-prueba-con-rol.test.mjs`

Lo que salió mal (A9, contado por mí): el banco nuevo armaba el `req` con `userRole` a mano en vez de
con `reqDeSesion`. Lo cazó en la tanda la comprobación de arriba, que ya existía.

Mutaciones: los dos rojos se inyectaron en `dist/`, y cada uno tumbó SOLO su test. Sin la regla de la
fracción cae ②. Sin el `tipoIva` en `lineasSinValorar` cae ④.

## Decisión (la del ticket, orquestador por delegación c.21978)

① Una sola unidad: PORCENTAJE 0-100, la que lee la emisión. ② El PATCH acepta 0-100 y responde
400 `tipo_iva_en_fraccion` si 0<x<1. ③ «Poner precios» lleva un selector de IVA con el del
documento preseleccionado. ④ `sinValorar` exige también `tipoIva`. La emisión NO se toca (regla 40).

## Lo hecho

- `partes.routes.ts` (PATCH `/admin/partes/:id`, clave `precios`): valida 0-100 y no 0-1. Una fracción
  0<x<1 da 400 `tipo_iva_en_fraccion` y no escribe. El 0 vale (exento).
  Mensajes firmados por el orquestador por delegación del fundador: SCRUM-1656 c.23312.
- `parteTrabajo.ts` · `lineasSinValorar`: una línea con precio y sin IVA sigue «sin valorar». Así la ficha
  ya no ofrece «+ Nueva factura» camino del 409 `parte_sin_precio`, y la lista de oficina la cuenta.
- `parteOficinaView.js`: una fila «IVA» con el selector de la casa. Viene preseleccionado con el IVA de
  las líneas si todas tienen el mismo y, si no, con el del documento (`TIPOS_ES[0]`). «Guardar precios»
  lo manda en cada línea. Si falta la pieza `tiposDeIva`, no se pinta y el guardado sigue como antes
  (fail-closed). El rótulo «IVA» no es nuevo: es R5 de c.23292.
- `styles.css`: 44 px para ese selector y para el de IVA de cada gasto en la factura del trabajo. Ese
  segundo es el defecto AB6 medido en yaqu.app verificando SCRUM-1980 (36×20, c.23309); el orquestador
  ordenó arreglarlo aquí.
- `tests/scrum1908-fila-con-boton.test.mjs`: el fixture `VALORADA` lleva ahora `tipoIva: 21`, porque
  «valorada» es con precio y con IVA. Lo que vigila no cambia.

## Fuera, y por qué

- Un IVA distinto por línea: el selector es uno por parte, como decía el ticket. El PATCH sigue aceptando
  un IVA por línea.
- Datos viejos guardados en fracción: en producción, el P12 (PT-2026-004) tiene `tipoIva` null, no 0.21.
  No he censado la base entera: desde aquí solo se lee por la API.

## Tanda

`npm test` en el worktree: lo que esta rama tumbaba (1344, 1908 ×3, 1340, 854, 976) se arregló. Queda
`scrum351` (junctions rotas en `.claude/worktrees` del checkout compartido de la máquina), que es del
entorno y no de esta rama.
