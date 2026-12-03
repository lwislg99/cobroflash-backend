# SCRUM-1895 · el jefe escribe «Qué hay que hacer» desde la ficha del trabajo

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:41:22Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (front), con la espec y la medición de S4.

A9: comprobación → `tests/scrum1662-notas-solo-admin.test.mjs`

**Skill UI:** cargada (yaqu-premium-ui). **Microcopy:** dos textos, FIRMADOS por el orquestador por delegación del fundador (SCRUM-1656, uso nº24), sin cambiar letra: ① «No se pudo guardar «Qué hay que hacer».» ② «Lo ve el operario asignado.»

## Medición (de S4, 2-dic-2026, `origin/main` d5ae6d6b7)

- No hace falta columna: `Job.queHayQueHacer` («Qué hay que hacer», SCRUM-1662, rótulo firmado c.21548) ya existe.
- El operario YA lo ve: en la ficha (`jobDetailView.js`, solo lectura, solo si hay texto), en la tarjeta de la lista (`jobsView.js:1168`), en la hoja del parte (`parteDetailView.js:906`; el GET lo trae en `partes.routes.ts:539-556`) y en el `.ics` (`trabajoParaElRol.ts`, `descripcionDelCalendario`).
- EL HUECO: solo se escribía en el alta manual «Trabajo nuevo» (`jobNuevoModal.js:57`, `tn-descripcion` → `trabajoDirecto.ts:142`). El trabajo que nace de un PRESUPUESTO ACEPTADO (`ensureJobForQuote`, `job.service.ts:121`) nace con la tarea en null y no había dónde escribirla. El backend estaba listo: `PATCH /admin/jobs/:id` acepta `queHayQueHacer` (`jobs.routes.ts:1096`; recorta, tope 2000, vacío → null; probado en `scrum1662-que-hay-que-hacer.test.mjs:122-143`).
- Permisos: el técnico PUEDE hacer PATCH de `queHayQueHacer` (SCRUM-120). Lo que se propone es solo de UI: el editor lo ve el jefe y el operario lee.

## La obra (S2)

| pieza | dónde |
|---|---|
| Línea «Qué hay que hacer»: para el jefe (`appUserRole === 'admin'`, lista BLANCA, SCRUM-147), SIEMPRE presente y abierta, con un `textarea` (`aria-labelledby="job-plega-rotulo-tarea"`, `maxlength` 2000) y la ayuda ② en `.detail-plega-ayuda`. Guarda en blur SOLO si cambió (comparando recortado, como recorta el servidor): `PATCH {queHayQueHacer}` → `refresh()`; si falla, vuelve el valor anterior y sale ① por `setStatus('error', …)` (el patrón del nombre del trabajo). El técnico —y un rol desconocido—, como hoy: lectura, y solo si hay texto. | `public/dashboard/js/jobDetailView.js` |
| `AYUDA_TAREA` y `ERROR_GUARDAR_TAREA`, al lado de `ROTULO_TAREA` y FUERA de `TEXTOS_EL_TRABAJO` (otra firma, otro registro). | `public/dashboard/js/jobTrabajoPlegable.js` |
| `.detail-tarea-campo`: el aspecto del campo de notas internas, con sus tokens, en clase y no en línea (regla 4). | `public/dashboard/css/styles.css` |
| El motivo de la entrada `PATCH /admin/jobs/:id::queHayQueHacer` dice ya que el editor existe. | `scripts/_sin-consumir-declarados.json` |

**Diferencia declarada con la espec (paso 1):** la espec decía «para el NO técnico». La casa decide los permisos de pantalla por LISTA BLANCA (SCRUM-147): un rol desconocido cae del lado seguro, y `tests/scrum1662-notas-solo-admin.test.mjs` lo exige (cero `textarea` para un rol desconocido). Con `!isTecnico` ese guard cayó en la regresión; se arregló el código (r41): el editor es del ADMIN, y el rol desconocido lee como el técnico. Para los dos roles que existen (admin, tecnico) el resultado es idéntico al de la espec.

**Diferencia declarada con la espec (paso 5):** la entrada de `_sin-consumir-declarados.json:186` NO estaba en `declaradas` sino en **`retiradas`**: ya cuenta como consumida desde SCRUM-1662 (el censo es por nombre y la ficha ya LEÍA el campo). Quitarla de ahí no la «pasa a consumida» —ya lo está— y borraría la defensa ③ del trinquete (`scrum1185`: una retirada que vuelve a salir sin consumir). Se queda en `retiradas` con el motivo actualizado.

## Tests

- **Nuevo** `tests/scrum1895b-tarea-editable.test.mjs` (7 casos, la ficha REAL en el banco con la red doblada, contando los PATCH): jefe sin tarea → línea abierta con campo y ayuda · rol desconocido → ningún campo (control) · jefe con tarea → la tarea en el campo · blur con cambio → 1 PATCH con `{queHayQueHacer}` y la ficha se recarga · blur sin cambio (también con espacios alrededor) → 0 PATCH · fallo → vuelve el valor y sale ①, sin el error interno · técnico → ningún campo (control). Rojo-primero visto (5 rojos con su motivo, el control del técnico verde). Mutaciones del catálogo: **4/4 mueren**.
- **Re-especificado** `tests/scrum1662-ficha-tarea-y-cobro.test.mjs`: el caso «sin tarea no hay línea» CAMBIA DE ESPEC para el jefe (firmado en 1895; no es un guard silenciado, r41): el técnico sigue sin línea, el jefe la tiene con su campo. El control del admin lee la tarea en el campo.

## AB6 (lo hecho y lo que no)

Etiqueta (`aria-labelledby` al rótulo de la línea) · toque: el campo tiene 3 filas, más de 44 px · sin estilo en línea · tokens de DESIGN.md (los del campo de notas). **No hecho:** capturas antes/después y la matriz de dispositivos; van en el cotejo r42 en producción.

## Pendiente

- r42: cotejo en yaqu.app tras el merge (ficha de un trabajo de +qa sin tarea: la línea sale con el campo; escribir, salir del campo, recargar y que siga).

## SCRUM-1895b · reparación del PR #3541 (S2, 3-dic-2026)

Dos rojos del CI, los dos con causa en la rama:
- **SCRUM-704** (serializar FUERA): el PATCH de la tarea mandaba el cuerpo como objeto (3 llamadas y el
  tope eran 2). Se arregla en el código: `body: JSON.stringify({ queHayQueHacer: … })`.
- **guard:detalle-trabajo-917** (16 hallazgos, F.1/F.2): su inventario iba por detrás de la espec de esta
  rama («Qué hay que hacer», para el jefe SIEMPRE presente y abierta). **Re-especificado, autorizado con
  nombre por el orquestador (chat 3-dic-2026)**, citando la conducta en este registro y los textos en
  SCRUM-1656 c.23093: `tarea` entra en `LINEAS_F` (5 → 6 en los casos del jefe; el técnico sin tarea,
  sin ella), y F.2 la exige ABIERTA al jefe; las demás siguen cerradas. En F.7 esa línea no se pulsa
  (la cerraría): se mide su campo y la ayuda firmada. Medido: 260/260; quitando la apertura en el
  producto, el guard cae en F.2 y F.7 nombrando la línea.
