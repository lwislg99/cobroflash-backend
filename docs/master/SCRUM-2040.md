# SCRUM-2040 · Las tres dudas de texto del editor de factura del trabajo

**Medido contra:** `origin/main` = `7a74d999e8ac3ed3e14df7bce1c5aa204700286b` · 2026-12-16T16:24:36Z (cabecera `Date:` de `api.github.com/zen`)
A9: sin fallo que generalice — el `restore` del control en rojo lo paró `guard-dangerous` (descartaba la inyección sin commitear); se siguió su propia salida «commitéalo»: commit de la inyección + `git revert`, sin crear el permiso de un solo uso
**Skill UI:** cargada (solo texto; reutiliza el aviso del editor y la tira que ya existían, nada visual nuevo)

**Firma:** SCRUM-2040 c.23636 (orquestador, 15-dic-2026, por delegación de la regla 39). Registro:
`docs/microcopy/2026-12-16-SCRUM-2040-editor-factura-del-trabajo.md`.

## Qué cambia

- `public/dashboard/js/presupuestoDelTrabajo.js`
  - a) `TEXTOS_FACTURA_DEL_TRABAJO.clienteDistinto`: el 409 `cliente_distinto_del_trabajo` de
    `/admin/jobs/:id/facturar` lleva su frase firmada (`e.avisoDelTrabajo`). Se puede reintentar.
  - b) `delTrabajo`: con 0 partes se omite el tramo de partes, como ya se hacía con 0 gastos.
  - c) sin título: «Del trabajo · 1 parte», sin cambios.
- `public/dashboard/js/quotesView.js`: el aviso de error del editor prefiere `e.avisoDelTrabajo` antes del
  `message` del servidor y del rótulo genérico. Una línea, en el `catch` posterior al POST: no es camino de
  emisión (el servidor no se toca; la factura no se emite por esto).
- Servidor, esquema y camino de emisión: **no se tocan.**

## Evidencia

- `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` ⑦ (a), ⑧ (b), ⑨ (c), cada literal anclado. ⑤
  pasa a usar `lineas_invalidas` como «otro código» (antes usaba el que ahora tiene frase propia) y
  comprueba que la frase del cliente distinto NO sale ahí.
- Rojo antes del cambio: commit `817daf114716c3749270dee1d48d4e9e947fb222` deja la pantalla de
  `origin/main` (`git diff --numstat`: 4/12 y 1/2) contra los tests nuevos → 9 tests, 7 pass, **2 fail**:
  ⑦ (`clienteDistinto` undefined) y ⑧ («0 partes» en la tira). ⑨ pasaba: es «se queda como está».
  Revertido en el commit siguiente; diff contra el de la funcionalidad, vacío.
- Verde: 7 ficheros (2014c, 1980c, 2014f, 1980, 601, 2014, 1150b) → 59 tests, 59 pass, 0 fail, 0 skipped.
- Mutaciones: catálogo → `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` (dos nuevas: el tramo de
  partes sin omitir, y el aviso sin `avisoDelTrabajo`).

## Aceptación → dónde se ve

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| a) 409 cliente_distinto_del_trabajo → «Esta factura tiene que ir al mismo cliente que el trabajo. Cambia el cliente o factura desde el trabajo correcto.» | `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` ⑦ |
| b) Con 0 partes, se omite el tramo de partes → «Del trabajo X · 1 gasto» | `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` ⑧ (rojo antes del cambio) |
| c) Se queda como está: «Del trabajo · 1 parte» | `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` ⑨ |
| verificado en yaqu.app | NO HECHO al empujar → tras el despliegue, en +qa (merchant 46), sin emitir |
