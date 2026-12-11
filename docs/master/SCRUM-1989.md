# SCRUM-1989 · meta-guard parte 3: «scrum1925-ia-disponible MUDO» en main y en todas las ramas

**Sesión:** S4 · 8-dic-2026 · rama `scrum-1989-mudez-1925` desde `origin/main` (caf0f4c06).

**Medido contra:** `origin/main` = `caf0f4c0691837043474a96bb90e5d18d6089145` · 2026-12-08T22:12Z (rama creada desde él, sin merges intermedios)

## ① Reproducido en local (no supuesto)

El meta-guard aplica al `dist` cada mutación de `MUTACIONES_QUE_ME_TUMBAN` y exige que caiga el test
que nombra. Las dos de `tests/scrum1925-ia-disponible.test.mjs` que apuntan al caso
«① disponibles(): «ninguno» → vacío…», aplicadas a mano sobre `dist/core/cerebro/cerebro.js`:

| Mutación | Ese test |
|---|---|
| `ofrece: () => false` → `ofrece: () => true` («ninguno» lo ofrece todo) | **pasa (MUDO)** |
| `elegido.ofrece(tarea) === true` → `true` | cae |

La causa no estaba en la pista del ticket (`_veredicto-mudez.json` es el censo de otra mudez, la de
los guards de texto, y no tiene nada que ver con esto). **Es la interacción de dos merges:** SCRUM-1950
envolvió TODO adaptador sin exención en la válvula del banco (`conUmbral`: `pasaSuBanco(tarea) &&
a.ofrece(tarea)`), «ninguno» incluido, y hoy ninguna tarea pasa su umbral
(`importador.mapeo_columnas`: 16/176 frente a 0,98). La válvula dice que no antes de preguntar a
«ninguno», así que su `ofrece` no se podía observar: cada PR por separado salió verde, y juntos,
mudo.

## ② La cura: el test deja de ser mudo de verdad (regla 41: nada se afloja ni se excluye)

- **Caso nuevo** en `scrum1925`: «① «ninguno» no anuncia nada AUNQUE la tarea pase su banco». Carga una
  SEGUNDA instancia de `cerebro.js` con la medida real de la tarea con todos los aciertos, re-sellada
  con `selloDeMedida`. Es solo un doble en memoria: `medidas.generado.ts` no se toca, y la caché de módulos
  se devuelve como estaba.
  - SUELO: en esa instancia, un «falso» con `comoModelo: true` (que obedece la válvula) SÍ ofrece la
    tarea. Si el sello no casara, saldría CIEGO en vez de un verde falso.
  - Control: en la instancia real la misma tarea sigue cerrada (el doble no se escapa).
  - Lo que vigila: «ninguno» → `[]` con la válvula abierta.
- La mutación de «ninguno» se mantiene igual (`de`/`a` intactos) y su `cae` apunta al caso que ahora
  la tumba. No se toca ningún fichero de `src/`.

Medido en local: limpio 9/9 en verde; con `ofrece: () => true` cae el caso nuevo (8/1); con
`elegido.ofrece(tarea) === true → true` caen 5. Vecinos (`scrum1924`, `1925`, `1925b`, `1927`, `1949`,
`1950`, `1951`, `1953`, `745`): 119/119. `meta-guard-mutaciones.mjs --solo-censo`: sale 0.

## ③ CI del PR #3595 y un error propio

Primer run (48174358667): el meta-guard sale verde en las tres partes y ya no aparece «scrum1925 MUDO».
La tanda, en cambio, cayó **por mí**: empujé sin pasar `npm run guards:entrada`, y la primera versión
de este registro iba sin la línea `**Medido contra:**` ni la línea `A9:` (SCRUM-267 ×3, y SCRUM-976 ④,
que los corre). No era un fallo del producto ni de 1925: este fichero no cumplía la norma.
Corregido en el commit siguiente. Lo que lo caza ya existe y funcionó:

A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`

Pendiente: el verde del run nuevo y un run de `main` con el meta-guard parte 3 en verde.
