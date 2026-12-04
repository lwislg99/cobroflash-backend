# SCRUM-1924 · 1.2·P1 — El cerebro completo: `crearCerebro(config)`, adaptador «falso» y registro de tareas (S1)

**Medido contra:** `origin/main` = `21f90122d02aef2c71dce34382fe2e88e5f0fac4` · 2026-12-04T07:09:08Z

Versión: 1.2 Tu IA (SCRUM-1819)

A9: sin fallo que generalice — dos tropiezos de instrumento, cazados antes de afirmar nada: el primer verde tenía un test que se tumbaba a sí mismo (su MENSAJE hacía `JSON.stringify` de la config con el getter que revienta; se cambió la etiqueta por el índice, la aserción no se tocó), y una de las nueve mutaciones salió CIEGA (el patrón buscaba `REGISTRO_TAREAS` y `tsc` emite `exports.REGISTRO_TAREAS`); corregido el patrón, muere. La mutación «desconocido cae a falso» SOBREVIVIÓ a la primera versión del test: le faltaban configs con nombre desconocido Y guion válido; añadidas, muere.

Puesto S1, encargo del orquestador (cabecera del relevo del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1924-cerebro-completo`. Espec: SCRUM-1924 + el contrato de S5 (CEREBRO-ENCHUFABLE.md, fuera del repo, §2.1-2.5 y §3) sobre el `cerebro.ts` que entró con SCRUM-1905 (#3563). Sin esquema, sin dependencias, sin variables de entorno nuevas (D3 sigue pendiente del fundador), sin texto visible.

## Qué se hizo (todo en `src/core/cerebro/cerebro.ts`)

- **① `crearCerebro(config?)`, la ÚNICA puerta.** Entiende dos configs: `{adaptador: 'ninguno'}` y `{adaptador: 'falso', guion}`. Todo lo demás —ausente, `null`, vacío, un nombre desconocido (`ollama-local`, `FALSO`, `' falso'`), un guion que no es objeto, una propiedad HEREDADA, un getter que revienta— cae a «ninguno». `crearCerebro` no lanza nunca. `crearCerebroNinguno` deja de exportarse: sus tres usos (`motor.ts`, `customersAdmin.routes.ts`, el test de 1905) pasan a `crearCerebro()`, con el mismo efecto. La rama abierta de S2 (`scrum-1905b-vista-previa`) no añade usos propios (medido con `git diff` contra su merge-base).
- **Alrededor de TODO adaptador**, las tres reglas comunes: la tarea se mira en el registro ANTES de llegar al adaptador; la `tareaVersion` de un `ok` la pone el registro; cualquier excepción es `{ok: false, motivo: 'error'}`.
- **② Adaptador «falso»** (para tests, sin red): guion por `TareaId`; UNA línea `{salida}` o `{fallo: <motivo del contrato>}` se repite siempre; una LISTA se contesta en orden y, agotada, da `no_disponible`. Tarea sin guion → `no_disponible`. Cada cerebro lleva su propia cola (el guion de quien llama no se consume) y devuelve una COPIA de la salida (`structuredClone`; lo que no se puede copiar es `error`). Una línea mal escrita (`null`, `{}`, `{fallo: 'inventado'}`, `salida` y `fallo` a la vez) es `error`, nunca un `ok`.
- **③ `REGISTRO_TAREAS`**, congelado hasta el fondo, y `definicionDeTarea(t)` (solo propiedades PROPIAS: `toString`, `__proto__`, `constructor` → `null`). Cada tarea: `{version, banco, umbral, ultimaMedida}`. Semilla, `importador.mapeo_columnas`:
  - `version: '1'` (primera en el repo; el prompt y el esquema todavía los arma el motor, no el registro: entrarán con un adaptador de red, y entonces un cambio de prompt sube la versión).
  - `umbral: 0.98` — el objetivo que el banco buscaba y no alcanzó (SCRUM-1879 c.23118, c.23120).
  - `ultimaMedida`: 2026-12-03, `SCRUM-1879 c.23167`, `acierto: 0.5` (H4 ciego, v4 congelada, primer intento; con una edición en la vista previa, 97,2 %), y `pruebaReal`: `SCRUM-1879 c.23151`, 0/192 sin editar y 192/192 con una edición. **No pasa su umbral**, y el test lo afirma: por eso el modelo solo sugiere.

## Medido

- **Rojo primero** contra `main` sin tocar (build de `21f90122d`): `tests/scrum1924-cerebro-completo.test.mjs` 10/10 en rojo.
- Verde: `scrum1924` 10/10 + `scrum1905-importador-motor` 22/22 = 32/32, 0 saltados.
- Mutaciones: una vez → `docs/master/evidencias/SCRUM-1924/mutar.mjs` — 9 mutaciones sobre `dist`, 9 mueren, 0 ciegas: sin la puerta del registro · desconocido cae a «falso» · `crearCerebro` relanza · `completar` relanza · cola compartida · sin copia de la salida · versión del adaptador en vez de la del registro · `in` (hereda del prototipo) en vez de `hasOwnProperty` · segunda fábrica exportada.
- Tanda completa: ver la sección «Tanda» (se anexa al acabar).

## Lo que NO hace este ticket

- No lee variables de entorno ni decide de dónde sale la config en producción (D3, fundador). En producción todo sigue siendo «ninguno».
- No trae `ollama-local` ni ningún adaptador de red; pedirlo cae a «ninguno».
- No valida la salida contra `esquemaSalida` dentro del cerebro (contrato §2.3): hoy la comprueba el dominio (`salidaValida` y los comprobadores del motor). Hará falta cuando entre un adaptador de red.
- No usa `umbral`/`ultimaMedida` para encender o apagar tareas: es la «segunda llave» de la propuesta §2.5bis, que va con D3.
