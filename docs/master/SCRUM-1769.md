# SCRUM-1769 · Crear trabajo escribiendo como se habla

## Pieza ① · ¿da error escribir mal en «Trabajo nuevo»? (S4, 24-dic-2026)

**Medido contra:** `origin/main` = `d3c56dfb62ab5310e35eb0f7b4cbb2cff1e0986b` · 2026-12-24T09:51:21Z
A9: comprobación → `docs/master/evidencias/SCRUM-1769/banco-erratas.mjs`

**No se ha cambiado código: en «Trabajo nuevo» no falla ningún texto.** El banco teclea en la pantalla real y contesta cada alta
con los validadores del servidor (`dist/`), sin guardar nada. Datos: `docs/master/evidencias/SCRUM-1769/medida-erratas.json`.

| campo | lo escrito | qué pasa |
|---|---|---|
| Qué hay que hacer | 6 textos: faltas, mayúsculas, fechas y teléfonos a su manera, símbolos, varias líneas | se crea; se guarda letra por letra |
| Dirección de la obra | 3 direcciones con faltas | se crea; se guarda letra por letra |
| Cliente | nada elegido | «Elige un cliente.» y no se manda (control) |
| Cliente, tecleando sobre la lista | «Jose», «jose peres» | encuentra a José Pérez |
| Cliente, tecleando sobre la lista | «Perez», «Naki» (por Ñaki) | no encuentra a nadie: solo busca por el principio y sin perdonar la ñ |

El modal no tiene campo de fecha ni de teléfono.

**Lo que sí rechaza o guarda mal está en «+ Nuevo cliente»**, el formulario de Clientes que se abre desde aquí (`customersView.js`, J2):

| campo | lo escrito | qué pasa |
|---|---|---|
| Teléfono y móvil | `600 12 34 56`, `+34 600…`, `0034…`, `600-12-34-56` | bien: `34600123456` |
| Teléfono y móvil | `600.12.34.56`, `600/12/34/56`, `600123456 (la mujer)` | **se guarda sin avisar como `34600.12.34.56`**, que `normalizePhone` da por inválido al enviar |
| Teléfono | `60012345` (falta una cifra) | se guarda sin avisar |
| Email | `jose@gmail,com`, `jose @gmail.com`, `josé@gmail.com` | no sale: lo para el aviso del navegador |
| Email | `jose@gmail` | «Revisa el email: no parece una dirección válida.» |
| NIF/CIF | `12345678z`, `12.345.678-Z` | bien |
| NIF/CIF | sin letra o con la letra mal | no se guarda, y el aviso de arriba no dice qué campo es |
| Nombre, descuento, código postal | con faltas, `10,5`, `28.801` | se guarda |

**Hipótesis, no medida:** los dos textos libres llevan el corrector del navegador (`spellcheck` activo), que subraya en rojo las
faltas. Eso se puede leer como «te da error», pero no impide crear el trabajo.

# SCRUM-1769c · encontrar al cliente en «Trabajo nuevo» escribiendo «Perez» o «Naki»

## 24-dic-2026 · S2

**Medido contra:** `origin/main` = `cd1c10438c8ea4161453d00af58b8c51bb1fd9ee` · 2026-12-24T10:30:47Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1769c-buscar-cliente-en-trabajo-nuevo.test.mjs`

Encima del desplegable de cliente va el buscador del presupuesto, con sus textos y sus botones (hasta cuatro). El desplegable
sigue entero, guarda el valor y conserva «+ Nuevo cliente» en su sitio. Pulsar un botón elige; teclear no elige ni quita.

| se teclea | antes (pieza ①) | ahora |
|---|---|---|
| «Perez», «Naki» | nadie | José Pérez, Ñaki |
| «perez jose» | sin medir | José Pérez |
| «Peres» | sin medir | «No hay ningún «Peres». ¿Es alguno de estos?» y José Pérez como botón, sin elegirlo |
| «zzzz» | nadie | «Sin resultados para tu búsqueda» |

- Regla en `public/dashboard/js/clienteContado.js` (nuevo, S2). `buscadorDeClientes.js` (J2) se usa y no se toca.
- Los parecidos salen solo si no coincide nadie: cada palabra tecleada, a una letra de una del nombre (cambiada, de más, de menos
  o dos cruzadas). Las de tres letras o menos tienen que estar tal cual: «Ada» no enseña a «Ana».
- Sin clientes no hay buscador; sigue el aviso de siempre. Con más de cuatro coincidencias se pintan cuatro, como en el presupuesto.
- El texto nuevo: `docs/microcopy/2026-12-24-SCRUM-1769-cliente-parecido.md`.

Medido tecleando en navegador a 390 y 1280, con cero, tres y 123 clientes: 20 pasadas, todas bien, sin desbordes y con los botones de
52 px o más. Banco y medida: `docs/master/evidencias/SCRUM-1769/banco-buscar-cliente.mjs` y `medida-buscar-cliente.json`.

Mutaciones: catálogo → tests/scrum1769c-buscar-cliente-en-trabajo-nuevo.test.mjs
