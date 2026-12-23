# SCRUM-2112 · Buscar un móvil guardado con «+34» escribiéndolo sin prefijo (y al revés)

## Arreglo del helper compartido `formasBuscables` · rama `scrum-2112-buscar-movil-con-prefijo`

**Medido contra:** `origin/main` = `ed64216773325770e1834f2420849260d2c0716d` · 2026-12-21T13:42:30Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — la premisa del ticket se midió corriendo antes de construir, y el rojo de la prueba salió por la aserción y no por el banco.

**Origen:** hallazgo de S4 en SCRUM-2063 paso ④ (PR #3759), anotado en `docs/master/SCRUM-2063.md`. La lectura de S4 era correcta y se comprobó corriendo el código de `origin/main`.

### El defecto, medido

`formasBuscables` (`src/modules/system/domain/identificadoresDuplicados.ts`) solo le ponía el «+» a la forma tecleada. Resultado sobre `origin/main`:

| Se teclea | Formas que daba | Falta |
|---|---|---|
| `010000001` | `010000001`, `+010000001`, `34010000001` | `+34010000001` |
| `+34010000001` | `+34010000001`, `34010000001`, `010000001` | — |

La búsqueda es por igualdad exacta, así que un cliente guardado como `+34…` no salía al buscarlo sin prefijo. En la matriz «cómo está guardado (3) × cómo se teclea (6)», fallaban **2 de 18** celdas: guardado con «+», tecleado nacional, con espacios o sin ellos.

### El arreglo

Una función: `formasBuscables`. Ahora cada forma numérica (la tecleada, la nacional y la internacional) se busca con «+» y sin él. No cambia cómo se guarda el teléfono ni `normalizePhone`, y la decisión de si es el mismo número sigue en `buscarCoincidencias`.

Se retira el parche de `clienteParaEspera.ts` (SCRUM-2063): el helper ya da todas esas formas. Diferencia que queda: el parche también ponía «+» al texto tecleado cuando era todo cifras con `00` delante (`+0034…`). Ninguna vía de alta guarda esa forma: el alta y los importadores pasan por `normalizePhone`, que quita el `00`.

### La prueba: `tests/scrum2112-buscar-movil-con-prefijo.test.mjs`

10 tests, con el código real de `dist/` y la base doblada (igualdad exacta, multi-comercio, y el banco lanza si le piden algo que no sabe evaluar). Números en el rango imposible de SCRUM-262.

| Camino | Guardado «+34», buscado sin prefijo | Al revés |
|---|---|---|
| El helper: la matriz 3 × 6 | ROJO antes (2/18) → verde | dentro de la matriz |
| El alta: `GET /admin/customers/duplicados` por el router | ROJO antes → verde | verde antes y después |
| Importador viejo: `importarClientes`, columnas fijo y móvil | ROJO antes → verde | verde antes y después |
| Importador del motor: `ejecutarImportacion` | verde antes y después | verde antes y después |
| Lista de espera: `clienteParaEspera`, sin el parche | verde antes (por el parche) → verde sin parche | verde antes y después |

- **Rojo antes** (código de `origin/main`, test nuevo): 10 tests · 7 pasan · **3 fallan** (matriz, alta, importador viejo), cada uno por su aserción.
- **Verde después:** 10 / 10. Tests vecinos (578, 884, 2063, 1905 ×2, 312, 1057, 578-formulario, 590b, utils): **125 / 125**.
- **Mutación** (volver a dar el «+» solo a la forma tecleada, con el parche ya retirado): **4 fallan** (matriz, alta, importador viejo y lista de espera, este último con «se intentó CREAR un cliente»). Restaurado byte a byte y recompilado.

Mutaciones: catálogo → `tests/scrum2112-buscar-movil-con-prefijo.test.mjs`

### Lo que no reproducía el defecto (MI LECTURA, para quien lo cierre)

- **El importador del motor** ya guardaba y buscaba el número completo, porque `telefonosDe` le pone el `34`. Se midió: una celda `010000001` sale como `34010000001`. Su test fija los dos sentidos.
- **El alta desde el panel:** el formulario manda el fijo con su prefijo (`numeroCompleto`, `public/dashboard/js/customersView.js:1228`). Por eso desde la pantalla casi nunca llegaba sin prefijo. El defecto era de la ruta, para cualquier llamada que mande el número sin él.
- **El importador viejo** (`importarClientes`) no lo llama ninguna ruta de `src/`: solo lo usan los tests. Lo busqué con grep, sin mirar más.
- **Los tres importadores del ticket:** en `src/` hay dos que usan `formasBuscables`, los dos de arriba. El de proveedores (`importadorCatalogo/proveedores.ts`) no busca por teléfono. Están cubiertos los dos importadores, el alta y la lista de espera.

### Hallazgo, sin tocar aquí (`docs/BUGS.md`)

El aviso de duplicados del alta no mira el **móvil**. La ruta busca solo en la columna `phone`, `IDENTIFICADORES` no tiene `mobile` y el formulario solo manda el fijo. Medido por el router con el banco: un cliente con `+34010000001` en `phone` avisa; el mismo número **solo en `mobile`** da `coincidencias: []`. Es otro defecto, porque cambia qué cuenta como duplicado y toca la pantalla.

### Fuera

Esquema, datos reales, cómo se guarda el teléfono, `normalizePhone`, textos y el camino de emisión: nada de eso se toca.
