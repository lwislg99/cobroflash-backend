# SCRUM-2114 · El aviso de duplicados del alta mira también el móvil

## Arreglo · rama `scrum-2114-duplicados-mira-el-movil`

**Medido contra:** `origin/main` = `b661abf29a1c52c8281c6a359b6439659f5dbd13` · 2026-12-21T15:03:36Z

**Skill UI:** cargada · `yaqu-premium-ui` y `DESIGN.md` leídos. El cambio de pantalla no es visual: qué parámetro manda el aviso y dos oyentes (salir del móvil, cambiar su prefijo). Ni un texto, ni una clase, ni un token nuevos.

A9: sin fallo que generalice — la premisa se midió corriendo antes de construir, y el choque con el guard de SCRUM-590b se paró y se devolvió hasta que hubo decisión firmada.

**Origen:** hallazgo del ayudante de SCRUM-2112 (`docs/master/SCRUM-2112.md`, «Hallazgo, sin tocar aquí»).

### La decisión que lo permite

El caso «⛔ el móvil NO se ha metido en la deduplicación — sigue en la mesa del fundador» de `tests/scrum590b-el-campo-en-la-pantalla.test.mjs` prohibía exactamente este arreglo. Se midió: con el arreglo puesto, ese caso caía. Se paró y se devolvió sin empujar.

La decisión la tomó el orquestador con la delegación general de firma, en **Jira SCRUM-1656, comentario 23797** (21-dic-2026; leído en Jira antes de tocar nada): el móvil entra en el aviso de duplicados con el criterio de P-CONT-3, «mismo VALOR en CUALQUIER campo identificador». Sigue siendo aviso y no bloqueo, y el nombre sigue fuera. Cubre las dos mitades: el formulario manda el móvil, y la ruta busca las formas del fijo y del móvil en las dos columnas.

Con esa cita, el caso del 590b pasa a fijar la decisión: el móvil está en `IDENTIFICADORES` (en los dos sentidos, con control positivo y negativo) y el formulario lo manda. El resto del 590b no se toca. El comentario `⏳ PENDIENTE DE SCRUM-590` de `identificadoresDuplicados.ts` se pone al día con la misma cita.

### El defecto, medido

`GET /admin/customers/duplicados` solo buscaba el número en `phone`, y no leía `?mobile=`. Por el router real de `dist/`, con la base doblada (igualdad exacta, multi-comercio, y el banco lanza si le piden algo que no sabe evaluar):

| Número guardado en | Tecleado (6 formas, con y sin «+34») × guardado (3 formas) | Avisa |
|---|---|---|
| `phone` (control) | 18 casos | 18 de 18 |
| solo `mobile` | 18 casos | **0 de 18** |

El formulario solo mandaba el fijo (`comprobarDuplicados`), y salir del campo del móvil no comprobaba nada.

### El arreglo

- **Ruta** (`customersAdmin.routes.ts`): lee `mobile`, junta las formas de `formasBuscables` del fijo y del móvil, y busca cada una en `phone` y en `mobile`. Trae `mobile` en el `select` y se lo pasa a `buscarCoincidencias`. Sigue siendo un filtro amplio: quien decide es la comparación canónica.
- **Dominio** (`identificadoresDuplicados.ts`): `{ campo: 'mobile', canon: canonParaComparar }` en `IDENTIFICADORES`, la línea que dejó preparada SCRUM-578. El cruce fijo↔móvil sale solo, porque la búsqueda ya compara todos contra todos.
- **Pantalla** (`customersView.js`): `comprobarDuplicados` manda `movilCompleto()` como `mobile` (prefijo + número, la misma regla que el fijo). Salir del móvil y cambiar su prefijo disparan la comprobación, como ya hacían el fijo y su prefijo.

No cambia cómo se guarda el teléfono ni el móvil, ni `normalizePhone`, ni ningún texto. Sin esquema y sin datos reales.

### La prueba: `tests/scrum2114-duplicados-mira-el-movil.test.mjs`

8 tests, sobre el código real de `dist/` y el modal real (banco de vistas, patrón de `scrum590b`). Números en el rango imposible de SCRUM-262.

| Qué | Antes (código de main) | Después |
|---|---|---|
| Control: número en `phone`, matriz 3 × 6 | verde | verde |
| 🔴 Número solo en `mobile`, buscado por `?phone=`, matriz 3 × 6 | **rojo (0/18)** | verde |
| 🔴 `?mobile=` contra `phone` y contra `mobile` (36 casos) | **rojo** (la ruta no preguntaba) | verde |
| No ensancha: otro número, vacío sin consulta, el propio cliente | rojo (no leía `?mobile=`) | verde |
| Control del modal: salir del fijo pregunta y enciende el aviso | verde | verde |
| 🔴 Salir del móvil pregunta por `mobile` con prefijo y enciende el aviso | **rojo** | verde |
| 🔴 Cambiar el prefijo del móvil vuelve a preguntar con el nuevo | **rojo** | verde |
| Sin números, salir del móvil no pregunta (con oyente presente) | rojo (sin oyente) | verde |

- **Rojo antes** (tests nuevos contra el código de `b661abf29`): 14 tests entre este fichero y `scrum590b` · 7 pasan · **7 fallan**, incluido el caso de la decisión del 590b.
- **Verde después:** 14 / 14. Vecinos (578 ×2, 2112, 1057, 590, 590b y este): **60 / 60**.

### Mutaciones

Mutaciones: catálogo → `tests/scrum2114-duplicados-mira-el-movil.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-2114/mutar.mjs`

El guion no tiene lista propia (SCRUM-1387): toma las 6 mutaciones distintas del catálogo del test (9 declaraciones), leídas por AST, y añade la fila M0. Aplica cada una en el fuente, compila, corre `scrum2114` y `scrum590b`, y restaura byte a byte. Base sin mutar: 14 / 14. Árbol commiteado antes de inyectar; al final, `git status` limpio y 14 / 14.

| Mutación | Caen |
|---|---|
| M0 · el código de main | 7 (rojo de antes) |
| M1 · la ruta busca solo en `phone` | 2 |
| M2 · `mobile` fuera de `IDENTIFICADORES` | 3, **incluido el caso de la decisión del 590b** |
| M3 · la ruta no lee `?mobile=` | 2 |
| M4 · el formulario no manda `mobile` | 3, incluido el caso del 590b |
| M5 · salir del móvil no comprueba | 2 |
| M6 · cambiar el prefijo del móvil no comprueba | 1 |

### Los importadores

- **El del motor** (`ejecutarImportacion`, el único que llama una ruta) ya buscaba las formas de los dos números en las dos columnas (`condicionesDeLlave`). Medido con una sonda de la base doblada: 8 de 8 casos encuentran al cliente, también guardado en `mobile` con el número en la columna «Teléfono». Lo fija `tests/scrum2112-buscar-movil-con-prefijo.test.mjs`.
- ⏳ **Hueco declarado, FUERA de este ticket: el importador viejo `importarClientes`.** Busca el fijo solo en `phone` y el móvil solo en `mobile`, sin cruzar. En la sonda, los 4 casos cruzados (fijo del CSV contra un móvil guardado, y al revés) vuelven a dar de alta al cliente. Ninguna ruta de `src/` lo llama (grep sobre `src/`, sin más): solo lo usan los tests. Queda fuera por la decisión de SCRUM-1656 c.23797.

### Fuera

Esquema, datos reales, cómo se guarda el teléfono y el móvil, `normalizePhone`, textos que ve el usuario, el camino de emisión y el importador viejo.
