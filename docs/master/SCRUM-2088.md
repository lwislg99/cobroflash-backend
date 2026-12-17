# SCRUM-2088 · el pre-push corre lo que sólo veía el CI, en la mitad de tiempo (S5) · rama `scrum-2088-pre-push-sin-hueco`

**Medido contra:** `origin/main` = `fea4a16f83805f940c96c8641bb202dc4859367d` · 2026-12-17T19:46:34Z (cabecera `Date:` de GitHub).

> S5, 17-dic-2026. Encargo del orquestador de Luis: meter en el pre-push lo que hoy sólo caza el CI, sin pasarse de tiempo.

A9: comprobación → `tests/scrum2088-el-pre-push-sin-hueco.test.mjs`

## Qué entra

| guard | runs del CI que tumbó | suelto, antes | suelto, después |
|---|---|---|---|
| `scrum1325b` | 1 (50106507480) | 5,7–6,0 s | 5,7 s (sin tocar) |
| `scrum846c` | 2 (48851664810, 50116788195) | 5,5–5,9 s | 3,9–4,1 s |
| `scrum411` | 1 (48811497103) | 33,4 s | 8,7 s |

Los runs salen de los logs: `evidencias/SCRUM-2088/rojos-recientes.mjs` lee las líneas `test at` de los 60 últimos
rojos (los dos del 17-dic eran runs cancelados y se conocían de antes). `scrum1325` a secas **no entra**: ejecuta el
bot de `dist/`, y en un árbol sin compilar cae, o peor, mide un `dist` viejo. Sigue en el CI, como todos.

## El pre-push entero, en esta máquina (8 núcleos)

| | ficheros | paso 1 | paso 2 | total |
|---|---|---|---|---|
| antes (1 pasada) | 39 | 52,7 s | 40,1 s | **93,9 s** |
| después (2 pasadas) | 42 | 18,4 y 17,6 s | 26,3 y 29,1 s | **45,7 y 48,5 s** |

Antes ya se pasaba del tope de 60 s que se fijó en SCRUM-1933. El tope no se ha tocado. Con main ya dentro, otra pasada: 39,1 s. Con los fallos plantados (otras
cinco pasadas, con la máquina más cargada) tardó entre 39,7 y 60,7 s: cabe, pero con carga roza.

## De dónde sale el tiempo

Las cinco curas quitan trabajo repetido. Ninguna cambia qué se mide, ningún umbral ni ninguna lista.

| guard | suelto, antes | después | qué se repetía |
|---|---|---|---|
| `scrum1349` | 35,4 s | 13 s | la misma orden de `git`, dos y tres veces por entrada |
| `scrum811c` | 40,1 s | 16,5 s | el parche de 1.966 unidades para mirar sólo las 447 de interfaz |
| `scrum723` | 16,9 s | 7,2 s | el censo del árbol entero, dos veces |
| `scrum411` | 33,4 s | 8,7 s | cuatro pasadas que analizaban los mismos ficheros |
| `scrum846c` | 5,8 s | 4,0 s | analizar ficheros sin `export`, y buscar el caso antes de mirar la arista |

Las cifras de «antes» de 1349, 811c, 723 y 411 son del cronómetro de la sesión anterior, con la máquina al 70 %; las de
«después», con ella tranquila. Parte de la bajada es eso. La comparación limpia es la del comando entero.

En `scrum811c`, las unidades que no tocan la interfaz llevan ahora `registros: null` («no leído»), no un conjunto vacío.

## Que miden lo mismo

`evidencias/SCRUM-2088/iguales.mjs` saca la huella de lo que devuelve cada instrumento; la de antes está en
`huella-antes.txt`. Iguales las nueve de 411, 811c y 846c. La décima, el censo de 723, cambia: lee el propio `tests/`,
que esta rama edita. Su detector no se ha tocado y su lista de hallazgos declarados, que compara por igualdad, pasa.

**El control que se pidió para 411:** un export que queda huérfano porque se borró su última llamada en OTRO fichero. Va
fijo en el test de este ticket, sobre un árbol fabricado y en el mismo proceso. Una memoria que contestara por la ruta sin
comparar el texto lo dejaría pasar: es la mutación declarada, y el test cae.

## Fallos plantados

`node docs/master/evidencias/SCRUM-2088/plantar.mjs`: planta, corre el pre-push entero y restaura. Los cuatro, salida 1:

- **846c** — un `censarPlantado` sin caso fabricado: cae nombrando fichero y función.
- **1325b** — una expresión con `\b` sin declarar en `src/`: cae nombrando fichero y línea.
- **411** — se borra en `src/app.ts` la única llamada a `tiposDeRetencionOrdenados`, sin tocar `retencionIrpf.ts`: cae
  nombrando el export.
- **los tres acelerados a la vez** — caen 723, 811c y 1349.

De paso, el pre-push cazó un rojo de verdad de esta rama: `scrum824` no veía de dónde colgaba el temporal de mi propio test.

Mutaciones: catálogo → `tests/scrum2088-el-pre-push-sin-hueco.test.mjs`
