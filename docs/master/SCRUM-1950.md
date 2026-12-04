# SCRUM-1950 · 1.6·IA② — Que el umbral MANDE: el cerebro no sirve una tarea que no pasa su banco; medida sellada por script y prompt versionado (S1)

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:22:28Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — la pieza nace de un hallazgo de la auditoría (R2: el registro no lo leía ningún código), no de un tropiezo mío; los rojos se vieron todos antes del push (abajo).

Puesto S1, encargo del orquestador (relevo del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). **GO del fundador: AUDITORIA-IA-4DIC.md §④ mejora 2 («top 2»), botón de las 15:50Z.** Rama `scrum-1950-umbral-manda`.

Sin esquema, sin dependencias, sin variables de entorno, sin flags y **sin texto visible nuevo**. Producción no cambia de comportamiento: su adaptador es «ninguno», que no servía nada antes y no sirve nada ahora.

## Qué se hizo

- **① La válvula** (`src/core/cerebro/cerebro.ts`, `veredictoDelBanco` + `conUmbral`): `crearCerebro` envuelve al adaptador elegido; una tarea que no pasa su banco **no se anuncia** en `disponibles()` y **no le llega** (`no_disponible`, sin modelo). Falla CERRADA, con un motivo por defecto: `sin_medida`, `sello_roto`, `otra_tarea`, `otra_version`, `otro_prompt`, `otra_metrica`, `cifras_incoherentes`, `perdidas_en_silencio`, `bajo_umbral` (un umbral que no es una proporción válida también cierra: nunca «sin umbral»). El importador ya tenía su repliegue: ante `no_disponible`, origen `'codigo'` (medido en el test).
  - **Exento: solo el «falso» de los tests**, que no llama a ningún modelo (contesta su guion). Con `comoModelo: true` obedece como uno de verdad; solo el `true` literal lo activa. Un adaptador nuevo nace **gobernado** (`exentoDelUmbral` ausente = obedece).
- **② `ultimaMedida` la escribe un script**: `scripts/cerebro/medir-tarea.mjs`. Lee el fichero de resultados del banco (fuera del repo), cuenta el primer intento y escribe (a) el **acta** `docs/cerebro/medidas/<tarea>.v<versión>.json` — solo cifras por ejecución, el sha256 del fichero de resultados y el de cada fichero del banco usado — y (b) **regenera entero** `src/core/cerebro/medidas.generado.ts`, con cada medida **sellada** (sha256 de su forma canónica). El registro toma `ultimaMedida` de ahí.
  - Escritura a mano: **la válvula la rechaza** (sello roto → no se sirve) **y el guard la caza** (el test regenera el fichero desde las actas y exige los mismos bytes).
  - El script **se niega** si el prompt del repo no aparece literal en ningún fichero del banco, o si la misma versión ya se midió con otro prompt.
- **③ Prompt versionado** (`src/core/cerebro/prompts.ts`, congelado): el prompt de `importador.mapeo_columnas` v1 es, literal, el que midió el H4 ciego (`banco-cerebro/hibrido/v4.mjs:80-96`, copia de la v3). Su huella va dentro de la medida; cambiar una letra deja la medida sin valor (`otro_prompt`) y el test exige subir la versión.
- **La medida real, regenerada por el script** desde `h4-ciego-qwen2.5_7b-instruct.json` (sha256 `e722cc54…`): **88/176 = 50 %**, 0 perdidas en silencio, 171/176 con una edición. Los ficheros del banco casan con lo congelado el 3-dic (`v4-congelado-H4.txt`: `v4.mjs` 6bb2367e…, `importador.mjs` 6cd00f19…, `casos.mjs` 0c590c23…). Las cifras son las que el registro tenía a mano (SCRUM-1879 c.23167): ahora salen de un fichero con hash.

## ④ La discrepancia 0,98 frente a D4 — DECIDIDA, con dato

La auditoría (§R2) anota: el registro pone `umbral: 0.98` y el PLAN-1.2 (D4) dice «importador: sin umbral, porque manda la vista previa». **Decisión: el umbral se queda en 0,98, y se define QUÉ mide: `puntos_0_ediciones` — puntos (campo × cliente) correctos al primer intento, sin ninguna edición, sistema combinado código+modelo; y además 0 filas perdidas en silencio.** D4 queda superada en ese punto.

El dato que decide (H4 ciego, primer intento, ficheros del banco):

| | 0 ediciones | ≤ 1 edición | perdidas en silencio |
|---|---|---|---|
| Qwen 2.5 7B + código (v4) | 88/176 = 50 % | 171/176 = 97,2 % | 0 |
| solo código («ninguno») | 88/176 = 50 % | 171/176 = 97,2 % | 0 |

- La vista previa protege los **datos** (la persona confirma); el umbral decide si se **consulta al modelo**. Son dos preguntas distintas.
- Una métrica de vista previa («≥ 95 % con ≤ 1 edición», la que sugería la auditoría) da **lo mismo con modelo y sin él**: habría encendido un modelo que no aporta ni un punto y cuesta 4-6 s por fichero y una GPU. Por eso no sirve para encender.
- La métrica viaja en la definición y en la medida, y la válvula exige que casen (`otra_metrica`): comparar un umbral con una cifra de otra cosa es exactamente lo que produjo la discrepancia.
- **Para el orquestador:** D4 vive en el PLAN-1.2 (fuera del repo) y su recomendación para el importador hay que corregirla allí. Las de las otras tareas de D4 no se tocan.

## Medido

- `tests/scrum1950-umbral-manda.test.mjs` — 7/7. Rojo-primero: «falso» `comoModelo` con la tarea bajo su umbral → `no_disponible` y `disponibles()` vacío; el mismo guion como doble → sirve (control positivo). El importador con ese cerebro → origen `'codigo'`, sin sugerencias.
- **Rojos vistos** (commit `673c731e8`, todo el árbol dentro antes de inyectar):
  - las 8 mutaciones del catálogo, una a una sobre `dist/`: las 8 MUEREN, restauradas byte a byte (runner local filtrado al test, porque `meta:mutaciones` corre las ~130 de la casa);
  - `medidas.generado.ts` con `"acierto": 0.99` escrito a mano: 3 tests rojos (válvula `sello_roto`, el guard del generado y la premisa);
  - una letra cambiada en el prompt sin subir la versión: 2 rojos, uno con «Sube la versión en el registro y vuelve a medir».
  - el script con un banco sin el prompt: `NO MIDO` y salida 1.
- Vecinas: `scrum1924`, `scrum1925`, `scrum1905-importador-motor`, `scrum1905b`: verdes sin tocarlas (61/61 en los cinco ficheros).
- **Con la 1951** (#3578, puerta única + `msMax`, aún sin mergear): merge de prueba limpio (`git merge-tree`), compilado y `scrum1950`+`scrum1951`+`scrum1924`+`scrum1925`+`scrum1905`: 53/53.

Mutaciones: catálogo → `tests/scrum1950-umbral-manda.test.mjs`

## Lo que NO cierra esta pieza (de la auditoría, otros tickets)

- **R1:** el banco sigue midiendo una COPIA del importador (`v4.mjs`), no el `motor.ts` de main, y el esquema de salida que arma el motor no es idéntico al del banco. Esta pieza ata la medida a su prompt y a los hashes de su banco, pero no hace que mida el producto: eso es la mejora 1 (banco en el CI).
- Las actas guardan cifras, no casos: con el banco fuera del repo, la medida se puede **recalcular** desde el acta, no **repetir**.
