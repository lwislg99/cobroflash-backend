# SCRUM-2122 · Importar CLIENTES deja su apunte en la base, probado contra Postgres (24-dic-2026)

**Medido contra:** `origin/main` = `110813a9176a1cc8ab0f78aa54b92a39d3a7e506` · 2026-12-24T18:18:15Z (hora de GitHub)

A9: sin fallo que generalice — el hueco (el test con base solo miraba productos y proveedores) salió al leerlo para decidir el cierre, y lo cierra el caso nuevo.

## La aceptación, cambiada

El ticket pedía ver la fila `importacion_ejecutada` en producción. Ninguna sesión lee la base de producción, así
que el orquestador la cambió el 24-dic-2026 por «probado contra Postgres en el check obligatorio». Nadie ha mirado
producción: esto no dice qué hay allí.

## Qué había y qué faltaba

- `tests/scrum2050-importar-en-base.test.mjs` importa por la ruta real contra Postgres, pero solo productos y
  proveedores, y del apunte solo miraba `entityType`.
- `tests/scrum2050-importar-deja-apunte.test.mjs` sí mira la fila de clientes entera, con la base doblada.

## Qué cambia

Un caso nuevo, como subprueba dentro del test con base que ya había: importa cuatro filas de clientes por
`/admin/customers/import/analizar` y `/ejecutar`, y lee `audit_logs`. Comprueba que hay UNA fila, su `meta` entero
(huella del fichero, cifras y lote), que es del negocio de la sesión, que no lleva datos de los clientes y que la
vista previa no apunta nada. La fila se busca por su lote en toda la base, no por negocio.

Va como subprueba a propósito: usa la app, la sesión y los dos negocios que ese test ya monta. El inventario de
SCRUM-419 cuenta los tests que piden base y sigue en 1 para este fichero; su salto, si no hay base, lo declara el
test que la contiene. Ninguna afirmación existente cambia, y `src/` no se toca.

## Lo que NO prueba

El apunte se escribe sin esperarlo (`recordAudit`, a propósito: un «error» haría repetir la importación). Si esa
escritura falla queda un `console.error`; si el proceso muere justo entonces, no queda nada.

## Medido

- Con Postgres local desechable: el test y su subprueba pasan, 0 saltados.
- Mutaciones sobre `dist/`: 6 de 6 mueren (no apunta, apunta dos veces, otro negocio, otra huella, filas dentro del
  `meta`, `meta` sin las rechazadas).

Mutaciones: una vez → `docs/master/evidencias/SCRUM-2122/mutar-2122.mjs`

## Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| Una importación de clientes deja su fila `importacion_ejecutada` con su `meta` y sin datos personales, probado contra Postgres en el check obligatorio | `tests/scrum2050-importar-en-base.test.mjs`, «importar clientes deja su fila en Postgres, con su meta y en su negocio» |
| Vista en producción | NO HECHO → retirada de la aceptación por el orquestador (24-dic-2026) |
