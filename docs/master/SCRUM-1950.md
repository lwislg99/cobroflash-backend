# SCRUM-1950 · 1.6·IA② — Que el umbral MANDE: el cerebro no sirve una tarea que no pasa su banco; medida sellada por script y prompt versionado (S1)

**Medido contra:** `origin/main` = `5e949567ad1b7e22f2a33b858356a06e01872221` · 2026-12-04T16:37:13Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — la pieza nace de un hallazgo de la auditoría (R2: el registro no lo leía ningún código), no de un tropiezo mío. Un aviso de entorno ya conocido: PowerShell 5.1 estropea las tildes al pasarlas como argumento a node (`daría` → `darÃ­a`); la nota del acta va sin ellas.

Puesto S1, encargo del orquestador (relevo del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). **GO del fundador: AUDITORIA-IA-4DIC.md §④ mejora 2 («top 2»), botón de las 15:50Z.** Rama `scrum-1950-umbral-manda`. Medida y decisión publicadas en **SCRUM-1950 c.23205**.

Sin esquema, sin dependencias, sin variables de entorno, sin flags y **sin texto visible nuevo**. Producción no cambia de comportamiento: su adaptador es «ninguno», que no servía nada antes y no sirve nada ahora.

## Qué se hizo

- **① La válvula** (`src/core/cerebro/cerebro.ts`, `veredictoDelBanco` + `conUmbral`): `crearCerebro` envuelve al adaptador elegido; una tarea que no pasa su banco **no se anuncia** en `disponibles()` y **no le llega** (`no_disponible`, sin modelo). Falla CERRADA, con un motivo por defecto: `sin_medida`, `sello_roto`, `otra_tarea`, `otra_version`, `otro_prompt`, `otra_metrica`, `cifras_incoherentes`, `perdidas_en_silencio`, `bajo_umbral` (un umbral que no es una proporción válida también cierra: nunca «sin umbral»). El importador ya tenía su repliegue: ante `no_disponible`, origen `'codigo'` (medido en el test).
  - **Exento: solo el «falso» de los tests**, que no llama a ningún modelo (contesta su guion). Con `comoModelo: true` obedece como uno de verdad; solo el `true` literal lo activa. Un adaptador nuevo nace **gobernado** (`exentoDelUmbral` ausente = obedece).
- **② `ultimaMedida` la escribe un script**: `scripts/cerebro/medir-tarea.mjs`. Mide con el **banco de la suite de SCRUM-1949** (`tests/_banco-ia-importador.mjs`: holdouts congelados + cintas de Qwen, contra el `motor.ts` real de `dist/`) y escribe (a) el **acta** `docs/cerebro/medidas/<tarea>.v<versión>.json` — solo cifras por juego, el sha256 de cada fichero del banco, de las cintas y del `motor.ts` medido — y (b) **regenera entero** `src/core/cerebro/medidas.generado.ts`, con cada medida **sellada** (sha256 de su forma canónica). El registro toma `ultimaMedida` de ahí.
  - Escritura a mano: **la válvula la rechaza** (sello roto → no se sirve) **y el guard la caza** (el test regenera el fichero desde las actas y exige los mismos bytes, y compara las cifras del acta con lo que el banco mide HOY).
  - El script **se niega** si el prompt del repo no aparece literal en el runner que grabó las cintas (`--prompt-en`, hoy `banco-cerebro/hibrido/v4.mjs`, sha256 6bb2367e…, el congelado del H4), o si la misma versión ya se midió con otro prompt.
- **③ Prompt versionado** (`src/core/cerebro/prompts.ts`, congelado): el prompt de `importador.mapeo_columnas` v1 es, literal, el que grabó las cintas (`v4.mjs:80-96`, copia de la v3). Su huella va dentro de la medida; cambiar una letra deja la medida sin valor (`otro_prompt`) y el test exige subir la versión.

### Cómo encaja con SCRUM-1949 (entró en main durante esta pieza, #3579)

La 1949 metió el banco en la suite y ató el registro a él copiando la cifra a mano en `cerebro.ts` (0,045 = puntos con 0 ediciones). Aquí:
- la cifra ya no se copia: la escribe el script **desde ese mismo banco**;
- `aciertoDelRegistro` (`tests/_banco-ia-importador.mjs`) pasa a la métrica decidida en ④, **sin redondeo** (la válvula exige `acierto === aciertos / de`); el ④ de `scrum1949` sigue exigiendo que el registro diga lo que mide el banco, ahora con la fuente de la medida (`SCRUM-<n> c.<c>`) y no solo la de la 1949;
- el mensaje del trinquete de `scrum1949` ya no manda tocar `cerebro.ts` a mano: manda correr el script;
- `scrum1924`: la foto de la semilla pasa a `SCRUM-1950 c.23205`, 16/176.
**Para S5 (dueña de la 1949):** son cambios a su instrumento por decisión de esta pieza (④), no para poner verde nada; los tres van en este PR.

## ④ La discrepancia 0,98 frente a D4 — DECIDIDA, con dato

La auditoría (§R2) anota: el registro pone `umbral: 0.98` y el PLAN-1.2 (D4) dice «importador: sin umbral, porque manda la vista previa». **Decisión: el umbral se queda en 0,98 y mide `puntos_aceptando_sugerencias`: los puntos (campo × cliente) del import si la persona ACEPTA las sugerencias del modelo, primer intento, H4 tal cual; y además 0 filas perdidas en silencio.** D4 queda superada en ese punto.

El dato (banco de la suite, `motor.ts` real, H4a+H4b, 176 puntos):

| | tal cual | NIF de relleno con control válido |
|---|---|---|
| 0 ediciones (el modelo NO puede moverlo) | 8 | 88 |
| **aceptando las sugerencias de Qwen** | **16** | 173 |
| mejor edición única (oráculo, informativa) | 86 | 175 |
| perdidas en silencio | 0 | 0 |

- **No «sin umbral»:** la vista previa protege los datos de lo que la persona no confirma, pero **aceptar** una sugerencia cambia lo que se importa. Si las sugerencias son malas, el botón «aceptar» importa datos malos: eso es lo que el umbral tiene que vigilar.
- **No «puntos con 0 ediciones»** (lo que el registro decía, y lo que yo mismo propuse en la primera versión de esta rama, antes de ver el motor real): con el motor de main, el plan es el MISMO con y sin modelo (ley ①, la 1949 lo comprueba en los 12 casos). Un umbral sobre esa cifra **no lo abriría ningún modelo**, por bueno que fuera: no sería una puerta, sería un muro.
- **No «≥ 95 % con ≤ 1 edición»** (la sugerencia de la auditoría): con el laboratorio daba 171/176 con modelo y sin él, y con el motor real la mejor edición única no depende del modelo: tampoco distingue un modelo bueno de uno inútil.
- La métrica viaja en la definición y en la medida, y la válvula exige que casen (`otra_metrica`): comparar un umbral con una cifra de otra cosa es exactamente lo que produjo la discrepancia.
- **Resultado: 16/176 = 9,1 % → la tarea NO se sirve.**

**Para el orquestador y el fundador (decisión abierta, no mía):** con los NIF de relleno corregidos (variante `nifValido` de la 1949) las sugerencias dan **173/176 = 98,3 %, que SÍ pasa 0,98**. Lo que hunde la variante «tal cual» son los NIF de los holdouts, que traen la letra de control mal y el motor rechaza la fila, no el modelo. El registro sigue la variante que eligió la 1949 («tal cual»). Si se decide que la representativa es la otra, la puerta se abre para el importador; sin efecto en producción mientras D3 no encienda un adaptador. D4 vive en el PLAN-1.2 (fuera del repo): su línea del importador hay que corregirla allí.

## Medido

- `tests/scrum1950-umbral-manda.test.mjs` — 8/8. Rojo-primero: «falso» `comoModelo` con la tarea bajo su umbral → `no_disponible` y `disponibles()` vacío; el mismo guion como doble → sirve (control positivo). El importador con ese cerebro → origen `'codigo'`, sin sugerencias.
- **Rojos vistos** (sobre `673c731e8` y, tras el merge, `1527a9ace`; todo el árbol en el commit antes de inyectar):
  - las 8 mutaciones del catálogo, una a una sobre `dist/`, antes y después del merge: las 8 MUEREN, restauradas byte a byte (runner local filtrado al test, porque `meta:mutaciones` corre las ~130 de la casa);
  - `medidas.generado.ts` con `"acierto"` escrito a mano: 3 tests rojos (válvula `sello_roto`, el guard del generado y la premisa);
  - una letra cambiada en el prompt sin subir la versión: 2 rojos, uno con «Sube la versión en el registro y vuelve a medir»;
  - el motor cambia (mutación `/^[06789]/` → `/^[0689]/` de la 1949 sobre `dist`, que mueve H4a de 78 a 77 con una edición): el acta queda desfasada → rojo con «Vuelve a medir con scripts/cerebro/medir-tarea.mjs». La otra mutación de la 1949 (`proporcion < -1`) NO mueve H4 (lo medí: cambia H, H2 y H3a) y mi test no la ve: esa la caza el trinquete de la 1949, que mira los seis juegos;
  - el script con un fichero que no tiene el prompt: `NO MIDO` y salida 1.
- Vecinas tras el merge: `scrum1949`, `scrum1924`, `scrum1925`, `scrum1905-importador-motor`, `scrum1905b`: verdes (70/70 con la mía).
- **Con la 1951** (#3578, puerta única + `msMax`, aún sin mergear): merge de prueba limpio sobre la primera versión, compilado y `scrum1950`+`scrum1951`+`scrum1924`+`scrum1925`+`scrum1905`: 53/53. El envoltorio pasa los argumentos de `responder` tal cual, así que su `AbortSignal` llega.
- `npm run pre-push` y `guards:entrada` verdes; los 5 de árbol entero, verdes.

Mutaciones: catálogo → `tests/scrum1950-umbral-manda.test.mjs`

## Lo que NO cierra esta pieza

- Las actas guardan cifras, no casos: el banco de la suite sí está en el repo, así que la medida se puede **repetir**; lo que no se puede repetir sin la máquina es grabar cintas nuevas (eso es otro modelo u otro prompt → otra versión).
- El esquema de salida que arma el motor no es el que grabó las cintas (la 1949 lo midió: las cintas se reproducen con el «falso»). Si un adaptador real usa el esquema del motor, la primera medida con ese adaptador es una versión nueva.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio.
- Rojo REAL de la rama en el CI del 4-dic: **scrum1295** (la tabla §3 de `dos-equipos.md` ganó filas y
  `.claude/carriles.json` + `.claude/rules/carril-s1.md` no se regeneraron: `node scripts/carriles.mjs generar`)
  y **scrum775 / SCRUM-1179-B** (suelo nuevo `definicionDeTarea · d.version` que el censo no sabe leer:
  la función vive en `src/`, fuera de su población). Declarado en «ciegos» de
  `scripts/_suelos-sin-leer-declarados.json` con su motivo, como el de `declarabilidadDe` (scrum844b).
- Local tras el arreglo: scrum1295 + scrum775 + scrum1950 32/32 · scrum411 + 652d + 683b + los de la rama 74/74.
